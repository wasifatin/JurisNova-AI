"""
Standalone External MCP Client Demonstration for JurisNova Justice Intelligence MCP Server.

Connects to a running JurisNova FastAPI + MCP server over Streamable HTTP (default: http://127.0.0.1:8000/mcp)
or boots an ephemeral local HTTP server when `--self-hosted` is passed, then:
  1. Authenticates and discovers tools, resources, and prompts over official MCP protocol
  2. Searches legal/regulatory evidence (`search_legal_evidence`)
  3. Verifies a real citation AND challenges a fabricated citation (`verify_legal_citation`)
  4. Runs a compliance gap & risk assessment (`analyze_compliance_gap`, `assess_legal_risk`)
  5. Independently verifies the AI finding (`verify_ai_finding`)
  6. Reads `jurisnova://regulations/catalog`

Usage (from `backend/`):
    $env:PYTHONPATH="."
    python scripts/run_mcp_demo.py --self-hosted
    # or against an already-running server:
    python scripts/run_mcp_demo.py --url http://127.0.0.1:8000/mcp
"""
import argparse
import asyncio
import json
import socket
import threading
import time
import httpx
import uvicorn

from app.mcp.client import JurisNovaMCPClient


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


async def run_demo(base_http_url: str, mcp_url: str, email: str, password: str) -> None:
    print(f"[1/6] Authenticating against {base_http_url}/api/v1/auth/login ...")
    async with httpx.AsyncClient(timeout=10.0) as http:
        auth_res = await http.post(
            f"{base_http_url}/api/v1/auth/login",
            json={"email": email, "password": password},
        )
        auth_res.raise_for_status()
        token = auth_res.json()["access_token"]
    print("      Authenticated successfully (JWT Bearer token acquired).")

    client = JurisNovaMCPClient(bearer_token=token, server_url=mcp_url)

    print(f"[2/6] Connecting via official MCP Streamable HTTP client to {mcp_url} ...")
    caps = await client.discover_capabilities()
    print(f"      Server: {caps['server_info']['name']} v{caps['server_info']['version']}")
    print(f"      Discovered {len(caps['tools'])} tools, {len(caps['resources'])} resources, {len(caps['prompts'])} prompts.")

    print("[3/6] Searching authorized legal & policy evidence (`search_legal_evidence`) ...")
    evidence = await client.call_tool(
        "search_legal_evidence",
        {"query": "mandatory retention of financial transaction audit logs in WORM storage", "jurisdiction": "Bangladesh", "top_k": 3},
    )
    print(json.dumps({"result_count": evidence.get("result_count"), "top_match": (evidence.get("results") or [{}])[0]}, indent=2))

    print("[4/6] Verifying primary citation AND rejecting fabricated citation (`verify_legal_citation`) ...")
    real_ver = await client.call_tool(
        "verify_legal_citation",
        {"citation_text": "archived in write-once-read-many (WORM) storage for a minimum duration of seven (7) years"},
    )
    fake_ver = await client.call_tool(
        "verify_legal_citation",
        {"citation_text": "Section 888 permits unencrypted plaintext password storage"},
    )
    print("      Real citation verified:", real_ver.get("exists"), "| confidence:", real_ver.get("confidence"))
    print("      Fake citation rejected:", not fake_ver.get("exists"), "| status:", fake_ver.get("verification_status"))

    print("[5/6] Running grounded gap analysis & independent verification (`analyze_compliance_gap` + `verify_ai_finding`) ...")
    gap = await client.call_tool(
        "analyze_compliance_gap",
        {
            "policy_text": "Financial transaction logs are archived in WORM storage for seven (7) years with automated checksums.",
            "req_code": "BB-ICT-3.2",
        },
    )
    first_assessment = (gap.get("assessments") or [{}])[0]
    ai_ver = await client.call_tool(
        "verify_ai_finding",
        {
            "finding_claim": first_assessment.get("explanation", ""),
            "cited_excerpt": first_assessment.get("evidence", {}).get("excerpt", ""),
            "req_code": "BB-ICT-3.2",
            "claimed_jurisdiction": "Bangladesh",
        },
    )
    print("      Gap Status:", first_assessment.get("status"), "| Operational Proof:", first_assessment.get("has_operational_proof"))
    print("      Independent Verification:", ai_ver.get("verification_status"), "| Passed:", ai_ver.get("verification_passed"))

    print("[6/6] Reading MCP Resource `jurisnova://regulations/catalog` ...")
    catalog = json.loads(await client.read_resource("jurisnova://regulations/catalog"))
    print(f"      Catalog Sources ({catalog.get('catalog_count')}):", [s["code"] for s in catalog.get("sources", [])])
    print("\n[SUCCESS] End-to-end Streamable HTTP MCP demonstration completed.")


def main() -> None:
    parser = argparse.ArgumentParser(description="JurisNova MCP Streamable HTTP Demo Client")
    parser.add_argument("--url", default="http://127.0.0.1:8000/mcp", help="MCP Streamable HTTP endpoint")
    parser.add_argument("--api-base", default="http://127.0.0.1:8000", help="JurisNova HTTP base URL")
    parser.add_argument("--email", default="fatinwasi321@jurisnova.ai")
    parser.add_argument("--password", default="123456789")
    parser.add_argument("--self-hosted", action="store_true", help="Start an ephemeral local uvicorn server for the demo")
    args = parser.parse_args()

    if not args.self_hosted:
        asyncio.run(run_demo(args.api_base, args.url, args.email, args.password))
        return

    from main import app as fastapi_app

    port = _find_free_port()
    config = uvicorn.Config(fastapi_app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    base_url = f"http://127.0.0.1:{port}"
    mcp_url = f"{base_url}/mcp"
    for _ in range(50):
        try:
            if httpx.get(f"{base_url}/health", timeout=1.0).status_code == 200:
                break
        except Exception:
            time.sleep(0.2)

    try:
        asyncio.run(run_demo(base_url, mcp_url, args.email, args.password))
    finally:
        server.should_exit = True
        thread.join(timeout=5)


if __name__ == "__main__":
    main()
