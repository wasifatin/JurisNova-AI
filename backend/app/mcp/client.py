import json
from typing import Any, Dict, List, Optional
import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from app.core.config import settings


def _extract_tool_payload(result: Any) -> Dict[str, Any]:
    structured = getattr(result, "structured_content", None) or getattr(result, "structuredContent", None)
    if structured and isinstance(structured, dict):
        if set(structured.keys()) == {"result"} and isinstance(structured["result"], dict):
            return structured["result"]
        return structured
    text_parts: List[str] = []
    for item in getattr(result, "content", []) or []:
        if getattr(item, "text", None):
            text_parts.append(item.text)
    raw = "\n".join(text_parts).strip()
    if raw:
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                if set(parsed.keys()) == {"result"} and isinstance(parsed["result"], dict):
                    return parsed["result"]
                return parsed
            return {"result": parsed}
        except Exception:
            return {"text": raw}
    return {"isError": getattr(result, "is_error", getattr(result, "isError", False))}


class JurisNovaMCPClient:
    """
    Genuine MCP Client using the official `mcp` Python SDK (`streamable_http_client` + `ClientSession`).
    Can connect either to a remote HTTP Streamable MCP endpoint or to the mounted FastAPI/ASGI app
    in-process for internal multi-agent tool invocation.
    """

    def __init__(
        self,
        bearer_token: str,
        server_url: Optional[str] = None,
        asgi_app: Optional[Any] = None,
        timeout_seconds: Optional[float] = None,
    ):
        self.bearer_token = bearer_token
        self.server_url = server_url or settings.MCP_SERVER_URL
        self.asgi_app = asgi_app
        self.timeout_seconds = timeout_seconds or settings.MCP_TIMEOUT_SECONDS

    def _build_http_client(self) -> tuple[str, httpx2.AsyncClient]:
        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        if self.asgi_app is not None or self.server_url.startswith("asgi://"):
            if self.asgi_app is None:
                from main import app as fastapi_app
                self.asgi_app = fastapi_app
            transport = httpx2.ASGITransport(app=self.asgi_app)
            client = httpx2.AsyncClient(
                transport=transport,
                base_url="http://127.0.0.1:8000",
                headers=headers,
                timeout=self.timeout_seconds,
            )
            return f"http://127.0.0.1:8000{settings.MCP_MOUNT_PATH}", client

        client = httpx2.AsyncClient(headers=headers, timeout=self.timeout_seconds)
        return self.server_url, client

    async def discover_capabilities(self) -> Dict[str, Any]:
        url, http_client = self._build_http_client()
        async with http_client:
            async with streamable_http_client(url, http_client=http_client) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    init_res = await session.initialize()
                    tools_res = await session.list_tools()
                    resources_res = await session.list_resources()
                    templates_res = await session.list_resource_templates()
                    prompts_res = await session.list_prompts()
                    return {
                        "server_info": {
                            "name": init_res.server_info.name if init_res.server_info else settings.MCP_SERVER_NAME,
                            "version": init_res.server_info.version if init_res.server_info else settings.VERSION,
                            "protocol_version": str(init_res.protocol_version),
                        },
                        "tools": [
                            {
                                "name": t.name,
                                "title": t.title,
                                "description": t.description,
                                "inputSchema": t.input_schema,
                            }
                            for t in tools_res.tools
                        ],
                        "resources": [
                            {
                                "uri": str(r.uri),
                                "name": r.name,
                                "title": r.title,
                                "description": r.description,
                                "mimeType": r.mime_type,
                            }
                            for r in resources_res.resources
                        ] + [
                            {
                                "uri": str(rt.uri_template),
                                "name": rt.name,
                                "title": rt.title,
                                "description": rt.description,
                                "mimeType": rt.mime_type,
                                "isTemplate": True,
                            }
                            for rt in templates_res.resource_templates
                        ],
                        "prompts": [
                            {
                                "name": p.name,
                                "title": p.title,
                                "description": p.description,
                                "arguments": [
                                    {"name": a.name, "description": a.description, "required": bool(a.required)}
                                    for a in (p.arguments or [])
                                ],
                            }
                            for p in prompts_res.prompts
                        ],
                    }

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        url, http_client = self._build_http_client()
        async with http_client:
            async with streamable_http_client(url, http_client=http_client) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    await session.initialize()
                    result = await session.call_tool(tool_name, arguments=arguments)
                    return _extract_tool_payload(result)

    async def read_resource(self, uri: str) -> str:
        url, http_client = self._build_http_client()
        async with http_client:
            async with streamable_http_client(url, http_client=http_client) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    await session.initialize()
                    res = await session.read_resource(uri)
                    contents = getattr(res, "contents", []) or []
                    return "\n".join(getattr(c, "text", "") for c in contents if getattr(c, "text", None))

    async def get_prompt(self, name: str, arguments: Optional[Dict[str, str]] = None) -> List[Dict[str, str]]:
        url, http_client = self._build_http_client()
        async with http_client:
            async with streamable_http_client(url, http_client=http_client) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    await session.initialize()
                    res = await session.get_prompt(name, arguments=arguments or {})
                    out = []
                    for msg in res.messages:
                        text = getattr(msg.content, "text", str(msg.content))
                        out.append({"role": str(msg.role), "content": text})
                    return out
