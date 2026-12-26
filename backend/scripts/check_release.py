"""Run from backend with python -m scripts.check_release against a fresh database."""
import os
import secrets
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient


def main():
    with TemporaryDirectory(ignore_cleanup_errors=True) as temp:
        root = Path(temp)
        os.environ.update(
            DATABASE_URL="sqlite:///" + (root / "release.db").as_posix(),
            UPLOAD_DIR=str(root / "uploads"), SECRET_KEY=secrets.token_urlsafe(48),
            ENVIRONMENT="production", DEBUG="false", DEMO_MODE="false",
            ALLOW_DEMO_AUTH_FALLBACK="false", EXTERNAL_INDEX_WORKER="true",
            OCR_REQUIRED="true", LLM_PROVIDER="local", CORS_ORIGINS="[]",
            GEMINI_API_KEY="", OPENAI_API_KEY="", MCP_ENABLED="true",
        )
        from main import app
        with TestClient(app) as client:
            assert client.get("/ready").status_code == 503
            assert client.get("/docs").status_code == 404
            docs = "/api/v1/documents"
            assert client.get(docs).status_code == 401

            def register(name):
                response = client.post("/api/v1/auth/register", json={
                    "full_name": name, "email": name+"@example.com",
                    "password": secrets.token_urlsafe(25)})
                response.raise_for_status()
                return {"Authorization": "Bearer " + response.json()["access_token"]}

            first = register("first")
            second = register("second")
            logs = "/api/v1/audits/logs"
            for headers, name in ((first, "first"), (second, "second")):
                events = client.get(logs + "?group=access", headers=headers).json()
                assert [(e["action"], e["user_email"]) for e in events] == [
                    ("ACCOUNT_REGISTERED", name + "@example.com")
                ]
            response = client.post(docs+"/upload", headers=first,
                                   files={"file": ("test.txt", b"Annual audit evidence")})
            response.raise_for_status()
            assert response.json()["status"] == "queued"
            path = docs + "/" + response.json()["id"]
            assert client.get(docs, headers=second).json() == []
            worker = subprocess.Popen([sys.executable, "-m", "app.index_worker"],
                                      creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            try:
                for _ in range(90):
                    assert worker.poll() is None, "worker exited"
                    if client.get("/ready").is_success and client.get(path, headers=first).json()["status"] == "indexed":
                        break
                    time.sleep(0.5)
                else:
                    raise RuntimeError("Worker did not complete indexing")
                assert client.get(path + "/chunks", headers=first).json()
                assert client.post(path + "/verify", headers=second).status_code == 404
                assert client.post(path + "/verify", headers=first).json()["verified"] is True
                assert client.get(logs + "?group=integrity", headers=second).json() == []
                event = client.get(logs + "?group=integrity", headers=first).json()[0]
                assert event["action"] == "EVIDENCE_INTEGRITY_VERIFIED"
                assert event["resource_id"] == response.json()["id"]
                print("Production startup, registration, workspace isolation, readiness and worker passed")
            finally:
                worker.terminate()
                worker.wait(timeout=30)


if __name__ == "__main__":
    main()
