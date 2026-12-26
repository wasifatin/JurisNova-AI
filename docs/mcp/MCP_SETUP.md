# JurisNova MCP Setup & Client Connection Guide

## 1. Prerequisites
- Python 3.10+ (tested on Python 3.13.5)
- Virtual environment with `backend/requirements.txt` installed (includes `mcp>=2.0.0`)

## 2. Starting the Streamable HTTP MCP Server
The MCP server starts automatically with the FastAPI backend:

```powershell
cd backend
.\.venv\Scripts\activate
$env:PYTHONPATH="."
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

- **Streamable HTTP Endpoint:** `http://127.0.0.1:8000/mcp`
- **Health & Diagnostics:** `http://127.0.0.1:8000/health`
- **Frontend MCP Explorer UI:** `http://localhost:3000/mcp`

## 3. Acquiring Credentials
Option A — **User JWT Bearer Token**:
```powershell
$resp = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/auth/login" -ContentType "application/json" -Body '{"email":"fatinwasi321@jurisnova.ai","password":"123456789"}'
$token = $resp.access_token
```

Option B — **Scoped MCP API Key (`jn_mcp_...`)**:
Generate a scoped key from the `/mcp` Explorer page or `POST /api/v1/mcp/keys`.

## 4. Connecting with an External Python MCP Client (`streamable_http_client`)
```python
import asyncio
import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

async def main():
    headers = {"Authorization": "Bearer <YOUR_JWT_OR_MCP_API_KEY>"}
    async with httpx2.AsyncClient(headers=headers, timeout=15.0) as http_client:
        async with streamable_http_client("http://127.0.0.1:8000/mcp", http_client=http_client) as (r, w):
            async with ClientSession(r, w) as session:
                await session.initialize()
                tools = await session.list_tools()
                print([t.name for t in tools.tools])
                res = await session.call_tool("search_legal_evidence", {"query": "WORM 7 years", "jurisdiction": "Bangladesh"})
                print(res)

asyncio.run(main())
```

## 5. Local Stdio Server Configuration (Claude Desktop / Local CLI)
```json
{
  "mcpServers": {
    "jurisnova-justice-intelligence": {
      "command": "C:\\path\\to\\backend\\.venv\\Scripts\\python.exe",
      "args": ["-m", "app.mcp.stdio_server"],
      "cwd": "C:\\path\\to\\backend",
      "env": {
        "PYTHONPATH": "."
      }
    }
  }
}
```
