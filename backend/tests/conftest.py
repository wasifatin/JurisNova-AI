"""Keep test fixtures out of developer and production databases."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory

_workspace = TemporaryDirectory(prefix="jurisnova-tests-", ignore_cleanup_errors=True)
root = Path(_workspace.name)
os.environ.update(
    DATABASE_URL="sqlite:///" + (root / "test.db").as_posix(),
    UPLOAD_DIR=str(root / "uploads"),
    DEMO_MODE="true",
    ALLOW_DEMO_AUTH_FALLBACK="true",
    MCP_ENABLED="true",
    ENVIRONMENT="test", EXTERNAL_INDEX_WORKER="false", OCR_REQUIRED="false",
    GEMINI_API_KEY="", OPENAI_API_KEY="",
)
