import time
from pathlib import Path

import httpx
import pymupdf
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.core.database import SessionLocal
from app.index_worker import tick
from app.models.all_models import Document, DocumentChunk, IndexJob
from app.services.document_processor import DocumentProcessor
from app.services.llm_provider import LLMProviderService
from main import app


def test_scan_with_real_tesseract(tmp_path):
    assert DocumentProcessor.ocr_available()
    path = tmp_path / "scan.pdf"
    with pymupdf.open() as source, pymupdf.open() as scan:
        page = source.new_page()
        page.insert_text((80, 140), "Document review number 253", fontsize=25)
        target = scan.new_page()
        target.insert_image(target.rect, pixmap=page.get_pixmap(dpi=150))
        assert not target.get_text().strip()
        scan.save(path)
    pages = DocumentProcessor.extract_from_pdf(str(path))
    assert pages and "document review" in pages[0]["text"].lower()


def test_worker_recovers_expired_lease(monkeypatch):
    monkeypatch.setattr(settings, "EXTERNAL_INDEX_WORKER", True)
    with TestClient(app) as client:
        assert client.get("/ready").status_code == 503
        response = client.post("/api/v1/documents/upload", files={"file": ("durable.txt", b"Annual reviews")})
        assert response.status_code == 200
        doc_id = response.json()["id"]
        assert response.json()["status"] == "queued"
    with SessionLocal() as db:
        job = db.get(IndexJob, doc_id)
        job.owner = "previous-worker"
        job.available_at = time.time() + 60
        db.get(Document, doc_id).status = "extracting"
        db.commit()
        assert not tick()
        job.available_at = time.time() - 1
        db.commit()
    assert tick()
    assert not tick()
    with SessionLocal() as db:
        assert db.get(IndexJob, doc_id) is None
        assert db.get(Document, doc_id).status == "indexed"
        assert db.query(DocumentChunk).filter_by(document_id=doc_id).count() == 1


def test_production_config():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, ENVIRONMENT="production", DEMO_MODE=True)
    import secrets
    cfg = Settings(_env_file=None, ENVIRONMENT="production", DEBUG=False, SECRET_KEY=secrets.token_urlsafe(48),
                   DEMO_MODE=False, ALLOW_DEMO_AUTH_FALLBACK=False, EXTERNAL_INDEX_WORKER=True,
                   OCR_REQUIRED=True, LLM_PROVIDER="local", CORS_ORIGINS=[])
    assert cfg.production


@pytest.mark.parametrize("provider", ["gemini", "openai"])
def test_provider_contract(monkeypatch, provider):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    monkeypatch.setattr(settings, "LLM_PROVIDER", provider)
    monkeypatch.setattr(settings, provider.upper()+"_API_KEY", "unit-test-placeholder")
    def fake_response(content):
        if provider == "gemini":
            data = {"candidates":[{"content":{"parts":[{"text":content}]}}], "usageMetadata":{"totalTokenCount":9}}
        else:
            data = {"choices":[{"message":{"content":content}}], "usage":{"total_tokens":9}}
        return httpx.Response(200, json=data)
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: fake_response('{"ok": true}'))
    result = LLMProviderService.generate_structured_reasoning("JSON", "test")
    assert result["success"] and result["parsed_json"]["ok"] and result["total_tokens"] == 9
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: fake_response("invalid"))
    assert not LLMProviderService.generate_structured_reasoning("JSON", "test")["success"]
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: httpx.Response(503))
    assert LLMProviderService.generate_structured_reasoning("JSON", "test")["inference_mode"] == "deterministic_fallback"


def test_register_password_validation():
    with TestClient(app) as client:
        for password in ("short", "a" * 73, "\u0985" * 25):
            response = client.post("/api/v1/auth/register", json={
                "email": "validation@example.com", "password": password, "full_name": "Test"})
            assert response.status_code == 422


def test_invalid_production_secrets():
    for secret in ("replace-with-strong-random-jwt-secret-before-production", "x" * 64):
        with pytest.raises(ValidationError, match="signing key"):
            Settings(_env_file=None, ENVIRONMENT="production", DEBUG=False, SECRET_KEY=secret,
                     DEMO_MODE=False, ALLOW_DEMO_AUTH_FALLBACK=False, EXTERNAL_INDEX_WORKER=True,
                     OCR_REQUIRED=True, LLM_PROVIDER="local", CORS_ORIGINS=[])
