import asyncio
import json
import pymupdf
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from main import app
from app.core.config import settings
from app.core.database import Base, SessionLocal
from app.db.seed import seed_reference_data
from app.models.all_models import User, Organization, RegulatorySource, Requirement
from app.api.dashboard import get_dashboard_metrics
from app.services.embedding_service import EmbeddingService
from app.services.report_generator import ReportGenerator


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_reference_data_without_demo_and_empty_dashboard():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        seed_reference_data(db)
        seed_reference_data(db)
        assert db.query(User).count() == db.query(Organization).count() == 0
        assert db.query(RegulatorySource).count() == 3
        assert db.query(Requirement).count() == 6
        org = Organization(name="Empty", slug="empty", industry="Insurance", jurisdiction="Global")
        db.add(org)
        db.flush()
        data = get_dashboard_metrics(org, db)
        assert data["overall_compliance_score"] is None
        assert data["compliance_trends"] == []
        assert data["open_compliance_findings"] == 0


def test_demo_disabled(client, monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    assert client.get("/api/v1/health").json()["demo_mode"] is False
    assert client.get("/api/v1/governance/reports/brief").status_code == 404


def test_unknown_source_and_assessment(client):
    body = {"policy_scope": "Retention", "regulatory_source_id": "unknown"}
    assert client.post("/api/v1/compliance/investigate", json=body).status_code == 404
    assert client.get("/api/v1/audits/export/pdf?assessment_id=unknown").status_code == 404


def test_ingestion(client):
    def upload(name, content):
        return client.post("/api/v1/documents/upload", files={"file": (name, content)})
    queued = client.post("/api/v1/documents/upload", files={"file": ("worker.txt", b"Deferred data policy")},
                         data={"defer_indexing": "true"}).json()
    assert queued["status"] == "queued"
    assert client.get("/api/v1/documents/" + queued["id"]).json()["status"] == "indexed"
    assert upload("old.doc", b"legacy").status_code == 400
    assert upload("blank.txt", b"   ").status_code == 422
    with pymupdf.open() as doc:
        doc.new_page()
        assert upload("scan.pdf", doc.tobytes()).status_code == 422
    docs = client.get("/api/v1/documents").json()
    assert {"OCR_REQUIRED", "FAILED"} <= {d["status"] for d in docs}
    uploaded = upload("new.txt", b"Service logs require quarterly retention review.")
    assert uploaded.status_code == 200, uploaded.text
    item = uploaded.json()
    assert item["status"] == "indexed" and item["chunk_count"] > 0
    uri = "/api/v1/documents/" + item["id"]
    assert client.get(uri + "/chunks").json()
    from pathlib import Path
    from app.models.all_models import Document
    from app.core.database import SessionLocal
    with SessionLocal() as db:
        source = Path(db.get(Document, item["id"]).file_path)
    assert source.is_file()
    assert client.delete(uri).status_code == 200
    assert not source.exists()
    assert client.get(uri).status_code == 404


def test_review_override_and_export_isolation(client, monkeypatch):
    res = client.post("/api/v1/compliance/investigate", json={
        "policy_scope": "Quarterly retention", "regulatory_source_id": "reg-bb-ict-2023"
    })
    assert res.status_code == 200, res.text
    assessment = res.json()
    for finding in assessment["findings"]:
        url = "/api/v1/compliance/findings/" + finding["id"] + "/review"
        body = {"human_review_status": "Overridden", "override_status": "Missing",
                "human_reviewer": "Unverified author", "human_review_notes": " "}
        assert client.patch(url, json=body).status_code == 422
        body["human_review_notes"] = "No artifact for this control."
        saved = client.patch(url, json=body)
        assert saved.status_code == 200, saved.text
        assert saved.json()["human_reviewer"] != body["human_reviewer"]
    current = client.get("/api/v1/compliance/assessments/" + assessment["id"]).json()
    assert current["overall_score"] == 0
    assert current["missing_count"] == len(current["findings"]) > 0
    assert client.get("/api/v1/dashboard/stats").json()["overall_compliance_score"] == 0
    uri = "/api/v1/audits/export/pdf?assessment_id=" + assessment["id"]
    response = client.get(uri)
    assert response.status_code == 200
    with pymupdf.open(stream=response.content, filetype="pdf") as pdf:
        text = " ".join(page.get_text() for page in pdf)
        assert "Officially Approved" not in text and "DEMO" in text
    captured = {}
    def capture(**kwargs):
        captured.update(kwargs)
        return b"%PDF-"
    monkeypatch.setattr(ReportGenerator, "generate_compliance_pdf", capture)
    client.get(uri)
    with SessionLocal() as db:
        from app.models.all_models import RiskAssessment, RemediationTask
        ids = [f["id"] for f in current["findings"]]
        assert len(captured["findings"]) == len(ids)
        for key, model in [("risks", RiskAssessment), ("remediations", RemediationTask)]:
            assert len(captured[key]) == db.query(model).filter(model.finding_id.in_(ids)).count()


@pytest.mark.parametrize("query,match,other", [
    ("harbor permits", "Annual harbor permits for ferries", "Warehouse inventory inspection"),
    ("নৌযান অনুমতি", "নৌযান অনুমতি নবায়ন", "ভূমি নিবন্ধন সেবা"),
])
def test_held_out_retrieval(query, match, other):
    embed = EmbeddingService._local_semantic_vector
    sim = EmbeddingService.cosine_similarity
    assert sim(embed(query), embed(match)) > sim(embed(query), embed(other))

def test_stream_records_actual_events(client):
    response = client.post("/api/v1/compliance/investigate",
                           headers={"Accept": "application/x-ndjson"},
                           json={"policy_scope": "Incident Response", "regulatory_source_id": "reg-bb-ict-2023"})
    events = [json.loads(line) for line in response.text.splitlines()]
    assessment = events[-1]["result"]
    assert len(set(event["stage"] for event in events[:-1])) == 8
    run = client.get("/api/v1/agents/runs/" + assessment["agent_execution_id"]).json()
    assert {event["step"] for event in events[:-1]} == {m["step_order"] for m in run["messages"]}


def test_missing_evidence_is_not_automatically_verified():
    from app.agents.workflow import independent_verification_node
    mapping = {"status": "Missing", "req_code": "NO-EVIDENCE", "evidence": {}}
    result = asyncio.run(independent_verification_node({"control_mappings": [mapping], "execution_trace": []}))
    assert mapping["verification_status"] == "Unverified"
    assert result["verification_score"] == 0
    assert not result["verification_passed"]
