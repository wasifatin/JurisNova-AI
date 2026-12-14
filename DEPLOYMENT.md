# JurisNova AI — Local Development & Deployment Guide

## 1. Local Development

### Backend (FastAPI + Official MCP Server)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
Copy-Item .env.example .env
$env:PYTHONPATH="."
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```
- REST API Docs: `http://127.0.0.1:8000/docs`
- Health & Model Transparency: `http://127.0.0.1:8000/health`
- Streamable HTTP MCP Endpoint: `http://127.0.0.1:8000/mcp`

### Frontend (Next.js 14)
```powershell
cd frontend
npm install
npm run dev
```
- Web UI: `http://localhost:3000`
- MCP Protocol Explorer: `http://localhost:3000/mcp`
- Justice Knowledge Graph: `http://localhost:3000/knowledge-graph`

---

## 2. Production Deployment Checklist

1. **Secrets & Auth:**
   - Generate a 256-bit `SECRET_KEY` via environment variables / secret manager.
   - Set `ALLOW_DEMO_AUTH_FALLBACK=False` and `DEBUG=False` in production.
2. **Database:**
   - Provision PostgreSQL with `pgvector` and set `DATABASE_URL`.
3. **LLM Runtime:**
   - Set `DEMO_MODE=False` and configure `GEMINI_API_KEY` or `OPENAI_API_KEY` to enable live LLM synthesis; without keys, JurisNova runs safely in `deterministic_fallback` mode and surfaces that status transparently.
4. **MCP Hardening:**
   - Place behind TLS (`https://api.yourdomain.com/mcp`).
   - Configure `MCP_ALLOWED_HOSTS` to exact production hostnames to preserve DNS rebinding protection.
   - Issue scoped `jn_mcp_...` API keys per external integration with minimal scopes (`mcp:read` vs `mcp:analyze` vs `mcp:evaluate`).
5. **Process Topology:**
   - Run `uvicorn main:app --host 0.0.0.0 --port 8000 --workers 1` (or multi-worker behind sticky sessions for stateful Streamable HTTP MCP sessions, or configure stateless HTTP mode for horizontally scaled MCP pods).
