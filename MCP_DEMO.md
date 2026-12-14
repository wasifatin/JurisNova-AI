# JurisNova MCP End-to-End Demonstration Guide

This demonstration proves that an external MCP-compatible client can discover, authenticate against, and invoke JurisNova tools and resources independently of the web frontend.

## Run Automated Self-Hosted Demonstration

```powershell
cd backend
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe scripts/run_mcp_demo.py --self-hosted
```

## Run Against a Running Backend Server

Start the server in Terminal 1:
```powershell
cd backend
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Run the external MCP client in Terminal 2:
```powershell
cd backend
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe scripts/run_mcp_demo.py --url http://127.0.0.1:8000/mcp
```

## Verified Demonstration Steps
1. Acquires a scoped Bearer JWT via `/api/v1/auth/login`.
2. Connects to `/mcp` using `mcp.client.streamable_http.streamable_http_client` + `ClientSession`.
3. Executes `initialize`, `list_tools` (9 tools), `list_resources` (4 entries including template), and `list_prompts` (5 workflows).
4. Invokes `search_legal_evidence` for Bangladesh Bank transaction log retention and inspects source authority, section, and confidence.
5. Invokes `verify_legal_citation` twice: once on a real WORM retention excerpt (verified, confidence `1.0`) and once on a fabricated claim (rejected as `Unverified`).
6. Invokes `analyze_compliance_gap` + `verify_ai_finding` to produce grounded gap analysis with independent verification.
7. Reads `jurisnova://regulations/catalog` to inspect the multi-jurisdiction source registry.
