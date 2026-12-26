from fastapi.testclient import TestClient

from app.services.legal_reasoning import LegalReasoningEngine
from main import app


def test_reject_wrong_obligation_and_wrong_authority():
    req = {"title": "72-hour ICO data breach notification", "req_code": "UK-GDPR-Art33"}
    for text in ["Customer data erasure policy within thirty days.",
                 "Report data breaches to Bangladesh Bank within 24 hours."]:
        result = LegalReasoningEngine.evaluate_obligation_alignment(req, [{"content": text}], False)
        assert not result["evidence"]["document_id"]
        assert result["status"] == "Missing"
        assert not result["confidence"]


def test_policy_terms_cannot_certify_runtime_enforcement():
    text = "Customer PII must be encrypted at rest using AES-256 and FIPS HSM hardware."
    result = LegalReasoningEngine.evaluate_obligation_alignment(
        {"title": "Encryption", "description": text},
        [{"content": text, "document_id": "policy"}], False)
    assert result["documented_coverage"]
    assert not result["has_operational_proof"]
    assert result["status"] == "Partially Implemented"


def test_read_only_sample_and_review_counts():
    with TestClient(app) as client:
        findings = client.get("/api/v1/compliance/findings").json()
        examples = client.get("/api/v1/dashboard/walkthrough").json()["reviews"]
        assert examples[0]["page"] == 3 and "AES-256" in examples[0]["excerpt"]
        assert examples[1]["excerpt"] is None
        data = client.get("/api/v1/dashboard/stats").json()
        assert data["review_counts"]["total"] == len(findings)
        assert data["open_compliance_findings"] == sum(f["human_review_status"] == "Pending" for f in findings)
        assert data["analysis_runtime"]["inference_mode"] == "deterministic_fallback"


def test_failed_integrity_copy_is_excluded_from_retrieval():
    from app.core.database import SessionLocal
    from app.models.all_models import Document
    from app.services.rag_engine import RAGEngine

    with TestClient(app), SessionLocal() as db:
        log = db.query(Document).filter_by(file_name="Access-Log.txt").first()
        assert log.integrity_status == "INTEGRITY CHECK FAILED"
        assert RAGEngine.hybrid_search(db, "access log", log.organization_id, doc_ids=[log.id]) == []
