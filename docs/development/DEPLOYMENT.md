# JurisNova AI — Local Development & Deployment Guide

## 1. Local development

The CI environment uses Python 3.14 and Node.js 22. Start both terminals at the repository root. The commands below create a dedicated demo database and upload folder. Use fictional documents only.

On macOS or Linux, activate the environment with `source .venv/bin/activate`, use `cp -n .env.example .env` for the template and replace PowerShell variable assignments with `export NAME=value`.

### Backend (FastAPI + Official MCP Server)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -c constraints.txt -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:DEMO_MODE="true"
$env:ENVIRONMENT="development"
$env:ALLOW_DEMO_AUTH_FALLBACK="true"
$env:LLM_PROVIDER="local"
$env:DATABASE_URL="sqlite:///./jurisnova-demo.db"
$env:UPLOAD_DIR="./uploads/demo"
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```
- REST API Docs: `http://127.0.0.1:8000/docs`
- Health & Model Transparency: `http://127.0.0.1:8000/health`
- Streamable HTTP MCP Endpoint: `http://127.0.0.1:8000/mcp`

### Frontend (Next.js 14)
```powershell
cd frontend
npm ci
npm run dev
```
- Web UI: `http://localhost:3000`
- MCP Protocol Explorer: `http://localhost:3000/mcp`
- Justice Knowledge Graph: `http://localhost:3000/knowledge-graph`

---

### Separate web and API deployments

The public demo runs Next.js on Vercel and FastAPI on Railway. Use the frontend directory as the web root and the backend directory as the API root. For direct requests, set `NEXT_PUBLIC_API_URL` to the public API base including `/api/v1` before building, and allow the web origin in the API CORS settings. For the Next.js proxy, leave that variable unset and set `API_ORIGIN` to the backend origin without the path at build time.

Persist both SQLite and uploads on a mounted volume. Check that both services deploy the intended commit. Confirm that the API schema at `/api/v1/openapi.json` lists `POST /api/v1/documents/{doc_id}/verify` before testing the library. A frontend deployment alone cannot update an older API.

Keep demo and production storage separate. Disabling demo mode does not remove existing demo records.

## 2. Single-host release

The Compose configuration targets one Linux host, one FastAPI process, one indexing worker and one Next.js server. The API and worker share a local named volume for SQLite and uploads. Use separate infrastructure for staging and production. This layout has a single point of failure. Do not use a network filesystem or scale replicas with this configuration.

### Start a staging instance

Use Docker with Compose v2. From the project root, run the following in a POSIX shell. For ongoing use, generate the key once and inject it from the hosting secret manager on every restart. Changing it signs users out.

```sh
export JURISNOVA_SIGNING_KEY="$(openssl rand -hex 32)"
docker compose config --quiet
docker compose up --build --wait --wait-timeout 180
curl --fail http://127.0.0.1:3000/api/v1/ready
docker compose exec -T api python -m scripts.check_release
```

The last command runs against a separate temporary database. The web server listens on host loopback. Next.js proxies /api/v1 to the internal API. Only the API container exposes /mcp inside the Compose network. External MCP clients require a separate authenticated TLS route and an explicit MCP_ALLOWED_HOSTS list. The browser explorer uses the internal client.

- Use a fresh volume. Demo data, uploads and developer environment files are excluded from images. Demo authentication, interactive API docs and debug mode are disabled. New registrations create independent organizations. Self-registration is open by default. Limit access at the proxy to approved users if registration should be private.
- Terminate HTTPS at a host reverse proxy. Configure request limits for login, registration, uploads and AI calls. Allow multipart overhead above 25 MiB and disable buffering for streamed investigation responses. Keep the direct API and worker private.
- Monitor /api/v1/ready for database, OCR files and worker heartbeat. Readiness returns 503 for a missing or stale heartbeat after 45 seconds. /api/v1/health reports API liveness and model selection. Monitor disk space, failed document counts and queue age separately. A heartbeat alone cannot establish indexing throughput.
- The worker claims jobs using a ten-minute lease renewed at each stage. An interrupted job becomes eligible after expiry. Three interrupted attempts exhaust retries. Unreadable scans and terminal failures require review and a corrected upload.
- Before upgrades, stop web traffic, stop the worker and API, and snapshot the entire records volume including SQLite and uploads together. Store encrypted off-host backups and verify a restore on an isolated host. Retain prior images and a matching volume snapshot for rollback. Avoid removing the volume when shutting down. Recheck readiness and sign-in after restoring.

### Optional live AI

Compose defaults to LLM_PROVIDER=local. Use only a provider approved to receive the documents being processed. For Gemini set LLM_PROVIDER=gemini, GEMINI_API_KEY, LLM_MODEL and EMBEDDING_MODEL. For OpenAI set LLM_PROVIDER=openai, OPENAI_API_KEY and OPENAI_MODEL. Select model IDs available to your account. Recreate both backend services after changes. Avoid switching embedding models on an existing index without rebuilding it.

Run `docker compose exec -T api python -m scripts.check_provider` to check structured generation with synthetic text. This makes a billable external request. The check does not send user documents or test embedding quality. Missing live credentials prevent production startup when a remote provider is selected. A failed live request can use deterministic fallback. Confirm the actual inference mode in the returned results.

### Release checks

Use Python 3.14 and Node 22 as in .github/workflows/test.yml. Run `python -m pytest -q` and `python -m scripts.check_release` from backend. In frontend run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, `npx playwright install chromium`, `npm test` and `npm run test:release`. Set TEST_PYTHON to the absolute backend interpreter path when it is outside PATH. The browser suites use local ports 8000 and 3198 sequentially and disposable storage. CI additionally builds and starts the Compose stack. Before accepting traffic, verify backups, HTTPS, deployment health, provider behavior and resource capacity with representative documents.
