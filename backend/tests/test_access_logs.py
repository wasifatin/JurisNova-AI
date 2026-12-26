from pathlib import Path

from fastapi.testclient import TestClient

from app.core.database import SessionLocal
from app.db.demo_integrity import SAMPLES
from app.models.all_models import Document
from main import app

API = "/api/v1"


def test_access_history():
    with TestClient(app) as client:
        email = "fatinwasi321@jurisnova.ai"
        for password, status in [("wrong-password", 401), ("123456789", 200)]:
            response = client.post(API + "/auth/login", json={"email": email, "password": password})
            assert response.status_code == status
        url = API + "/audits/logs?group=access"
        rows = client.get(url + "&limit=2").json()
        assert [r["action"] for r in rows] == ["LOGIN_SUCCESS", "LOGIN_FAILED"]
        assert all(r["user_email"] is None and r["ip_address"] == "Hidden" for r in rows)
        assert all(value not in str(rows) for value in (email, "wrong-password", "123456789", "access_token"))
        assert client.get(url + "&limit=1&offset=1").json() == rows[1:]
        assert client.get(url + "&offset=-1").status_code == 422
        assert client.get(url + "&limit=0").status_code == 422
        assert client.get(API + "/audits/logs?group=invalid").status_code == 422


def test_access_log_integrity_history():
    with TestClient(app) as client:
        url = API + "/documents"
        name = "Access-Log.txt"
        demo = next(d for d in client.get(url).json() if d["title"] == "Demo - Access Log (edited copy)")

        def check(doc_id, passed, expected_edit):
            result = client.post(f"{url}/{doc_id}/verify").json()
            assert result["verified"] is passed
            assert result["expected_demo_edit"] is expected_edit
            event = client.get(API + "/audits/logs?group=integrity&limit=1").json()[0]
            assert event["action"] == ("EVIDENCE_INTEGRITY_VERIFIED" if passed else "EVIDENCE_INTEGRITY_FAILED")
            assert event["resource_id"] == doc_id
            assert event["details"]["expected_demo_edit"] is expected_edit

        check(demo["id"], False, True)
        upload = client.post(url + "/upload", files={"file": (name, (SAMPLES / name).read_bytes(), "text/plain")})
        doc_id = upload.json()["id"]
        assert doc_id != demo["id"]
        try:
            check(doc_id, True, False)
            with SessionLocal() as db:
                with Path(db.get(Document, doc_id).file_path).open("ab") as stored:
                    stored.write(b"unexpected change")
            check(doc_id, False, False)
        finally:
            assert client.delete(f"{url}/{doc_id}").is_success
