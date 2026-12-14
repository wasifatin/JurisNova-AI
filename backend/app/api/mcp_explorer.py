from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_org, get_current_user, require_roles
from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, generate_mcp_api_key
from app.mcp.auth import ALL_MCP_SCOPES
from app.mcp.client import JurisNovaMCPClient
from app.mcp.server import MCP_PROMPT_CATALOG, MCP_RESOURCE_CATALOG, MCP_TOOL_CATALOG
from app.models.all_models import MCPApiKey, MCPInvocationLog, User

router = APIRouter(prefix="/mcp", tags=["MCP Ecosystem & Diagnostics"])


class MCPToolInvokeRequest(BaseModel):
    tool_name: str
    arguments: Dict[str, Any] = Field(default_factory=dict)


class MCPKeyCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    scopes: List[str] = Field(default_factory=lambda: ["mcp:read", "mcp:analyze"])


@router.get("/status")
async def get_mcp_status(
    org=Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    logs = (
        db.query(MCPInvocationLog)
        .filter((MCPInvocationLog.organization_id == org.id) | (MCPInvocationLog.organization_id == None))
        .order_by(MCPInvocationLog.created_at.desc())
        .limit(100)
        .all()
    )
    total_calls = len(logs)
    success_calls = sum(1 for l in logs if l.status == "success")
    error_calls = sum(1 for l in logs if l.status in ("error", "denied", "rate_limited"))
    unique_clients = sorted({l.client_id for l in logs})

    return {
        "server_name": settings.MCP_SERVER_NAME,
        "version": settings.VERSION,
        "enabled": settings.MCP_ENABLED,
        "status": "online" if settings.MCP_ENABLED else "disabled",
        "transport": "Streamable HTTP (official mcp Python SDK) + Local Stdio",
        "endpoint": settings.MCP_MOUNT_PATH,
        "auth_required": True,
        "auth_schemes": ["Bearer JWT", "Scoped MCP API Key (jn_mcp_...)"],
        "rate_limit_per_min": settings.MCP_RATE_LIMIT_PER_MIN,
        "max_request_bytes": settings.MCP_MAX_REQUEST_BYTES,
        "timeout_seconds": settings.MCP_TIMEOUT_SECONDS,
        "tools_count": len(MCP_TOOL_CATALOG),
        "resources_count": len(MCP_RESOURCE_CATALOG),
        "prompts_count": len(MCP_PROMPT_CATALOG),
        "connected_clients": unique_clients,
        "usage_stats": {
            "total_invocations": total_calls,
            "success_count": success_calls,
            "error_or_denied_count": error_calls,
        },
        "recent_errors": [
            {
                "id": l.id,
                "target_name": l.target_name,
                "status": l.status,
                "error_message": l.error_message,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs if l.status != "success"
        ][:10],
    }


@router.get("/discover")
async def discover_mcp_capabilities(
    org=Depends(get_current_org),
    user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """
    Uses the real JurisNovaMCPClient (Streamable HTTP + ClientSession) to perform
    live protocol-level capability discovery (initialize, list_tools, list_resources, list_prompts).
    """
    token = create_access_token(subject=user.id, extra_claims={"org_id": org.id})
    client = JurisNovaMCPClient(bearer_token=token)
    try:
        return await client.discover_capabilities()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"MCP capability discovery failed: {str(exc)}")


@router.post("/invoke")
async def invoke_mcp_tool(
    payload: MCPToolInvokeRequest,
    org=Depends(get_current_org),
    user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """
    Executes an MCP tool over the real Streamable HTTP MCP protocol via JurisNovaMCPClient.
    """
    token = create_access_token(subject=user.id, extra_claims={"org_id": org.id})
    client = JurisNovaMCPClient(bearer_token=token)
    try:
        result = await client.call_tool(payload.tool_name, payload.arguments)
        return {
            "tool_name": payload.tool_name,
            "transport": "streamable-http",
            "result": result,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"MCP tool invocation failed: {str(exc)}")


@router.get("/history")
def get_mcp_invocation_history(
    limit: int = Query(30, ge=1, le=200),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    logs = (
        db.query(MCPInvocationLog)
        .filter((MCPInvocationLog.organization_id == org.id) | (MCPInvocationLog.organization_id == None))
        .order_by(MCPInvocationLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": l.id,
            "client_id": l.client_id,
            "actor_subject": l.actor_subject,
            "transport": l.transport,
            "operation_type": l.operation_type,
            "target_name": l.target_name,
            "status": l.status,
            "latency_ms": l.latency_ms,
            "request_summary": l.request_summary,
            "error_message": l.error_message,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/keys")
def list_mcp_api_keys(
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer"])),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    keys = (
        db.query(MCPApiKey)
        .filter(MCPApiKey.organization_id == org.id)
        .order_by(MCPApiKey.created_at.desc())
        .all()
    )
    return [
        {
            "id": k.id,
            "name": k.name,
            "key_prefix": k.key_prefix,
            "role": k.role,
            "scopes": k.scopes,
            "is_active": k.is_active,
            "last_used_at": k.last_used_at.isoformat() if k.last_used_at else None,
            "created_at": k.created_at.isoformat() if k.created_at else None,
        }
        for k in keys
    ]


@router.post("/keys")
def create_mcp_api_key(
    payload: MCPKeyCreateRequest,
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer"])),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    valid_scopes = [s for s in payload.scopes if s in ALL_MCP_SCOPES] or ["mcp:read"]
    raw_key, prefix, key_hash = generate_mcp_api_key()
    rec = MCPApiKey(
        organization_id=org.id,
        created_by_user_id=user.id,
        name=payload.name,
        key_prefix=prefix,
        key_hash=key_hash,
        role=user.system_role,
        scopes=valid_scopes,
        is_active=True,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {
        "id": rec.id,
        "name": rec.name,
        "key_prefix": rec.key_prefix,
        "api_key": raw_key,
        "scopes": rec.scopes,
        "note": "Store this key securely; it will not be shown again.",
    }
