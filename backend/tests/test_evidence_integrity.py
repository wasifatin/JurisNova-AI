import hashlib
from pathlib import Path
from fastapi.testclient import TestClient

from main import app
from app.core.database import SessionLocal
from app.models.all_models import AuditLog, Document
from app.services.evidence_integrity import (
    INTEGRITY_CHECK_FAILED,
    INTEGRITY_VERIFIED,
    compute_sha256_bytes,
    compute_sha256_file,
    verify_file_integrity,
)


def test_sha256_helpers_match_hashlib(tmp_path: Path):
    payload = b"JurisNova evidence payload for cryptographic integrity verification."
    expected = hashlib.sha256(payload).hexdigest()

    assert compute_sha256_bytes(payload) == expected

    file_path = tmp_path / "evidence.txt"
    file_path.write_bytes(payload)
    assert compute_sha256_file(file_path) == expected


def test_verify_file_integrity_unchanged_and_modified(tmp_path: Path):
    original_bytes = b"Original audit policy evidence: retain transaction logs for 7 years."
    expected_hash = hashlib.sha256(original_bytes).hexdigest()

    evidence_file = tmp_path / "policy.txt"
    evidence_file.write_bytes(original_bytes)

    unchanged = verify_file_integrity(evidence_file, expected_hash)
    assert unchanged["status"] == INTEGRITY_VERIFIED
    assert unchanged["verified"] is True
    assert unchanged["expected_hash"] == expected_hash
    assert unchanged["recalculated_hash"] == expected_hash
    assert "does not establish legal authenticity" in unchanged["scope_notice"]
    assert "prove the identity" in unchanged["scope_notice"]

    # Modify a single byte / append tamper text
    evidence_file.write_bytes(original_bytes + b" [tampered]")
    modified = verify_file_integrity(evidence_file, expected_hash)
    assert modified["status"] == INTEGRITY_CHECK_FAILED
    assert modified["verified"] is False
    assert modified["expected_hash"] == expected_hash
    assert modified["recalculated_hash"] == hashlib.sha256(original_bytes + b" [tampered]").hexdigest()
    assert modified["recalculated_hash"] != expected_hash


def test_verify_file_integrity_missing_file_or_hash(tmp_path: Path):
    missing_file = verify_file_integrity(tmp_path / "does-not-exist.txt", "a" * 64)
    assert missing_file["status"] == INTEGRITY_CHECK_FAILED
    assert missing_file["verified"] is False
    assert missing_file["recalculated_hash"] is None

    sample = tmp_path / "sample.txt"
    sample.write_bytes(b"hello")
    missing_hash = verify_file_integrity(sample, None)
    assert missing_hash["status"] == INTEGRITY_CHECK_FAILED
    assert missing_hash["verified"] is False


def test_upload_and_verify_unchanged_and_modified_document_workflow():
    content = b"Section 4.2: All transaction audit logs must be archived in immutable WORM storage for 7 years."
    expected_hash = hashlib.sha256(content).hexdigest()

    with TestClient(app) as client:
        upload_res = client.post(
            "/api/v1/documents/upload",
            files={"file": ("evidence_retention.txt", content, "text/plain")},
            data={"category": "Audit Evidence"},
        )
        assert upload_res.status_code == 200, upload_res.text
        uploaded = upload_res.json()
        doc_id = uploaded["id"]

        assert uploaded["file_name"] == "evidence_retention.txt"
        assert uploaded["sha256_hash"] == expected_hash
        assert uploaded["hash_algorithm"] == "SHA-256"
        assert uploaded["integrity_status"] == INTEGRITY_VERIFIED
        assert uploaded["created_at"]
        assert uploaded["doc_metadata"]["sha256_hash"] == expected_hash

        # Confirm DB persistence of hash, document id, filename, upload timestamp, and metadata
        with SessionLocal() as db:
            db_doc = db.get(Document, doc_id)
            assert db_doc is not None
            assert db_doc.id == doc_id
            assert db_doc.file_name == "evidence_retention.txt"
            assert db_doc.sha256_hash == expected_hash
            assert db_doc.created_at is not None
            assert db_doc.doc_metadata.get("sha256_hash") == expected_hash
            stored_file_path = Path(db_doc.file_path)

            upload_audit = (
                db.query(AuditLog)
                .filter(AuditLog.resource_id == doc_id, AuditLog.action == "DOCUMENT_UPLOADED")
                .first()
            )
            assert upload_audit is not None
            assert upload_audit.details["sha256_hash"] == expected_hash

        # 1. Verify unchanged document
        verify_ok = client.post(f"/api/v1/documents/{doc_id}/verify")
        assert verify_ok.status_code == 200, verify_ok.text
        ok_data = verify_ok.json()
        assert ok_data["document_id"] == doc_id
        assert ok_data["file_name"] == "evidence_retention.txt"
        assert ok_data["sha256_hash"] == expected_hash
        assert ok_data["recalculated_hash"] == expected_hash
        assert ok_data["status"] == INTEGRITY_VERIFIED
        assert ok_data["verified"] is True
        assert "does not establish legal authenticity" in ok_data["scope_notice"]

        # 2. Simulate post-upload file modification on disk
        tampered_content = content + b"\nUnauthorized modification."
        stored_file_path.write_bytes(tampered_content)

        verify_fail = client.post(f"/api/v1/documents/{doc_id}/verify")
        assert verify_fail.status_code == 200, verify_fail.text
        fail_data = verify_fail.json()
        assert fail_data["status"] == INTEGRITY_CHECK_FAILED
        assert fail_data["verified"] is False
        assert fail_data["sha256_hash"] == expected_hash
        assert fail_data["recalculated_hash"] == hashlib.sha256(tampered_content).hexdigest()
        assert fail_data["recalculated_hash"] != expected_hash

        # Document record and Audit trail reflect the verification history
        doc_after = client.get(f"/api/v1/documents/{doc_id}").json()
        assert doc_after["integrity_status"] == INTEGRITY_CHECK_FAILED

        logs = client.get("/api/v1/audits/logs?limit=20").json()
        doc_actions = [log["action"] for log in logs if log.get("resource_id") == doc_id]
        assert "EVIDENCE_INTEGRITY_VERIFIED" in doc_actions
        assert "EVIDENCE_INTEGRITY_FAILED" in doc_actions

        # Clean up uploaded test file
        assert client.delete(f"/api/v1/documents/{doc_id}").status_code == 200


def test_evidence_and_mcp_resource_expose_sha256_integrity():
    import asyncio
    import json
    from app.mcp.client import JurisNovaMCPClient

    content = b"Unique WORM retention clause for SHA-256 evidence traceability."
    expected_hash = hashlib.sha256(content).hexdigest()

    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "fatinwasi321@jurisnova.ai", "password": "123456789"},
        )
        assert login.status_code == 200
        jwt_token = login.json()["access_token"]

        upload_res = client.post(
            "/api/v1/documents/upload",
            files={"file": ("worm_trace.txt", content, "text/plain")},
            data={"category": "Audit Evidence"},
        )
        assert upload_res.status_code == 200
        doc_id = upload_res.json()["id"]

        async def _check_mcp():
            mcp_client = JurisNovaMCPClient(bearer_token=jwt_token, asgi_app=app)
            raw = await mcp_client.read_resource(f"jurisnova://evidence/{doc_id}")
            return json.loads(raw)

        mcp_doc = asyncio.run(_check_mcp())
        assert mcp_doc["document_id"] == doc_id
        assert mcp_doc["sha256_hash"] == expected_hash
        assert mcp_doc["integrity_status"] == INTEGRITY_VERIFIED

        # Run investigation targeting the uploaded document and confirm EvidenceResponse includes SHA-256
        inv_res = client.post(
            "/api/v1/compliance/investigate",
            json={
                "policy_scope": "WORM retention clause",
                "regulatory_source_id": "reg-bb-ict-2023",
                "document_ids": [doc_id],
            },
        )
        assert inv_res.status_code == 200, inv_res.text
        assessment = inv_res.json()
        evidence_items = [
            ev
            for f in assessment["findings"]
            for ev in f.get("evidence_items", [])
            if ev.get("document_id")
        ]
        assert evidence_items, "Expected the uploaded evidence to be cited"
        for item in evidence_items:
            assert item["document_id"] == doc_id
            assert item["document_sha256"] == expected_hash
            assert item["document_integrity_status"] == INTEGRITY_VERIFIED

        assert client.delete(f"/api/v1/documents/{doc_id}").status_code == 200


def test_changed_queued_file_is_rejected(monkeypatch):
    from app.core.config import settings
    from app.index_worker import tick
    from app.models.all_models import DocumentChunk

    monkeypatch.setattr(settings, "EXTERNAL_INDEX_WORKER", True)
    with TestClient(app) as client:
        response = client.post("/api/v1/documents/upload", files={"file": ("queued.txt", b"First version")})
        response.raise_for_status()
        doc_id = response.json()["id"]
        uri = "/api/v1/documents/" + doc_id
        assert client.post(uri + "/verify").status_code == 409
        with SessionLocal() as db:
            Path(db.get(Document, doc_id).file_path).write_bytes(b"Changed before indexing")
        assert tick()
        with SessionLocal() as db:
            doc = db.get(Document, doc_id)
            assert doc.status == "FAILED"
            assert doc.integrity_status == INTEGRITY_CHECK_FAILED
            assert db.query(DocumentChunk).filter_by(document_id=doc_id).count() == 0
        assert client.delete(uri).status_code == 200


def test_legacy_document_cannot_gain_a_new_baseline():
    with TestClient(app) as client:
        response = client.post("/api/v1/documents/upload", files={"file": ("legacy.txt", b"Older record")})
        response.raise_for_status()
        doc_id = response.json()["id"]
        with SessionLocal() as db:
            doc = db.get(Document, doc_id)
            doc.sha256_hash = doc.hash_algorithm = doc.last_verified_at = None
            doc.doc_metadata = {}
            doc.integrity_status = "NOT VERIFIED"
            db.commit()
        uri = "/api/v1/documents/" + doc_id
        result = client.post(uri + "/verify").json()
        assert result["verified"] is False
        assert result["sha256_hash"] is None
        assert client.get(uri).json()["sha256_hash"] is None
        assert client.delete(uri).status_code == 200


def test_existing_database_upgrade_is_repeatable(monkeypatch):
    from sqlalchemy import create_engine, inspect
    from app.core import database

    engine = create_engine("sqlite://")
    monkeypatch.setattr(database, "engine", engine)
    with engine.begin() as conn:
        conn.exec_driver_sql("CREATE TABLE documents (id TEXT PRIMARY KEY)")
        conn.exec_driver_sql("CREATE TABLE evidence (id TEXT PRIMARY KEY)")
        conn.exec_driver_sql("INSERT INTO documents VALUES ('legacy')")
    database.ensure_schema_columns()
    database.ensure_schema_columns()
    with engine.connect() as conn:
        assert conn.exec_driver_sql(
            "SELECT id, sha256_hash, integrity_status FROM documents"
        ).one() == ("legacy", None, "NOT VERIFIED")
    assert {"document_sha256", "document_integrity_status"} <= {
        col["name"] for col in inspect(engine).get_columns("evidence")
    }
    engine.dispose()
