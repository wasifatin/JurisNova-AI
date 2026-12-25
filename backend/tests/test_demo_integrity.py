from hashlib import sha256
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.db.demo_integrity import AUDIT_FILES, POLICIES, SAMPLES, seed_integrity_samples
from app.models.all_models import Document
from main import app


def test_demo_library_integrity_and_restart():
    names = set(AUDIT_FILES) | set(POLICIES.values())
    with TestClient(app) as client:
        def records():
            return [d for d in client.get("/api/v1/documents").json() if d["file_name"] in names]

        rows = records()
        assert len(rows) == len(names) == 7
        assert {row["file_name"] for row in rows} == names
        seed_integrity_samples()
        assert [d["id"] for d in records()] == [d["id"] for d in rows]
        for row in rows:
            name = row["file_name"]
            expected = name != "Access-Log.txt"
            assert row["status"] == "indexed" and row["chunk_count"] > 0
            assert row["integrity_status"] == ("INTEGRITY VERIFIED" if expected else "INTEGRITY CHECK FAILED")
            with SessionLocal() as db:
                path = Path(db.get(Document, row["id"]).file_path)
                assert not path.samefile(SAMPLES / name)
                assert (path.read_bytes() == (SAMPLES / name).read_bytes()) == expected
            result = client.post(f"/api/v1/documents/{row['id']}/verify").json()
            assert result["verified"] is expected
            assert result["sha256_hash"] == sha256((SAMPLES / name).read_bytes()).hexdigest()
            assert result["recalculated_hash"] == sha256(path.read_bytes()).hexdigest()


def test_policy_sample_uploads():
    with TestClient(app) as client:
        for name in POLICIES.values():
            response = client.post("/api/v1/documents/upload",
                                   files={"file": ("test-" + name, (SAMPLES / name).read_bytes())})
            assert response.is_success, response.text
            doc = response.json()
            assert doc["status"] == "indexed" and doc["chunk_count"] > 0
            assert client.post(f"/api/v1/documents/{doc['id']}/verify").json()["verified"]
            assert client.delete(f"/api/v1/documents/{doc['id']}").is_success


def test_legacy_demo_uploads_use_independent_references():
    with TestClient(app) as client:
        for name, edited in [("Access-Review.pdf", False), ("Access-Log.txt", True)]:
            data = (SAMPLES / name).read_bytes() + (b"edited" if edited else b"")
            doc = client.post("/api/v1/documents/upload", files={"file": (name, data)}).json()
            try:
                with SessionLocal() as db:
                    row = db.get(Document, doc["id"])
                    row.sha256_hash = None
                    row.doc_metadata = {}
                    row.integrity_status = None
                    db.commit()
                seed_integrity_samples()
                row = client.get(f"/api/v1/documents/{doc['id']}").json()
                assert row["doc_metadata"]["integrity_reference"] == "demo_original"
                assert row["sha256_hash"] == sha256((SAMPLES / name).read_bytes()).hexdigest()
                result = client.post(f"/api/v1/documents/{doc['id']}/verify").json()
                assert result["verified"] is not edited
                assert "demo original" in result["scope_notice"]
            finally:
                client.delete(f"/api/v1/documents/{doc['id']}")


def test_existing_demo_without_policy_placeholders(monkeypatch, tmp_path):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.api import documents
    from app.core.database import Base
    from app.db import demo_integrity
    from app.models.all_models import Organization, User

    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine)
    monkeypatch.setattr(demo_integrity, "SessionLocal", sessions)
    monkeypatch.setattr(documents, "SessionLocal", sessions)
    monkeypatch.setattr(demo_integrity.settings, "UPLOAD_DIR", str(tmp_path))
    with sessions() as db:
        db.add(Organization(id="org-acme-fintech-01", name="Demo", slug="demo"))
        db.add(User(id="usr-super-admin-01", email="demo@example.org",
                    hashed_password="unused", full_name="Demo"))
        db.commit()

    seed_integrity_samples()
    seed_integrity_samples()
    with sessions() as db:
        assert db.query(Document).count() == 7
        for key, name in POLICIES.items():
            doc = db.query(Document).filter_by(file_name=name).one()
            assert (doc.title, doc.category) == demo_integrity.POLICY_DETAILS[key]
            assert doc.status == "indexed" and doc.chunk_count > 0
            assert doc.integrity_status == "INTEGRITY VERIFIED"
            assert Path(doc.file_path).read_bytes() == (SAMPLES / name).read_bytes()
