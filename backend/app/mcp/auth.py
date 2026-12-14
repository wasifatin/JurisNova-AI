from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from app.core.database import SessionLocal
from app.core.security import decode_token_claims, hash_mcp_api_key
from app.models.all_models import MCPApiKey, Organization, OrganizationMember, User


ALL_MCP_SCOPES = ["mcp:read", "mcp:analyze", "mcp:evaluate"]

ROLE_TO_SCOPES = {
    "Super Administrator": ["mcp:read", "mcp:analyze", "mcp:evaluate"],
    "Organization Administrator": ["mcp:read", "mcp:analyze", "mcp:evaluate"],
    "Compliance Officer": ["mcp:read", "mcp:analyze", "mcp:evaluate"],
    "Risk Analyst": ["mcp:read", "mcp:analyze"],
    "Lead Auditor": ["mcp:read", "mcp:evaluate"],
    "Auditor": ["mcp:read", "mcp:evaluate"],
    "Viewer": ["mcp:read"],
}


@dataclass
class MCPCallerContext:
    organization_id: str
    subject: str
    client_id: str
    role: str
    scopes: List[str]
    transport: str = "streamable-http"


class JurisNovaMCPTokenVerifier(TokenVerifier):
    """
    Verifies Bearer tokens presented to the JurisNova MCP Server over Streamable HTTP.
    Supports:
      1. JurisNova JWT access tokens (from /api/v1/auth/login)
      2. Scoped JurisNova MCP API keys (prefix `jn_mcp_`)
    Never falls back to unauthenticated access.
    """

    async def verify_token(self, token: str) -> Optional[AccessToken]:
        if not token or len(token) > 4096:
            return None

        db = SessionLocal()
        try:
            # Path A: Scoped MCP API Key (`jn_mcp_...`)
            if token.startswith("jn_mcp_"):
                key_hash = hash_mcp_api_key(token)
                api_key = (
                    db.query(MCPApiKey)
                    .filter(MCPApiKey.key_hash == key_hash, MCPApiKey.is_active == True)
                    .first()
                )
                if not api_key:
                    return None
                api_key.last_used_at = datetime.now(timezone.utc)
                db.commit()
                scopes = list(api_key.scopes or ["mcp:read"])
                if "mcp:read" not in scopes:
                    scopes.append("mcp:read")
                return AccessToken(
                    token=token,
                    client_id=f"mcp-key:{api_key.key_prefix}",
                    scopes=scopes,
                    subject=f"apikey:{api_key.name}",
                    claims={
                        "organization_id": api_key.organization_id,
                        "role": api_key.role,
                        "auth_type": "api_key",
                    },
                )

            # Path B: JurisNova User JWT
            claims = decode_token_claims(token)
            if not claims or not claims.get("sub"):
                return None

            user_id = str(claims["sub"])
            user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
            if not user:
                return None

            org_id = claims.get("org_id")
            role = user.system_role or "Viewer"
            if org_id:
                mem = (
                    db.query(OrganizationMember)
                    .filter(
                        OrganizationMember.user_id == user.id,
                        OrganizationMember.organization_id == org_id,
                    )
                    .first()
                )
                if not mem and user.system_role != "Super Administrator":
                    return None
                if mem:
                    role = mem.role
            elif user.memberships:
                org_id = user.memberships[0].organization_id
                role = user.memberships[0].role
            else:
                org = db.query(Organization).first()
                if not org:
                    return None
                org_id = org.id

            scopes = ROLE_TO_SCOPES.get(role, ["mcp:read"])
            exp = claims.get("exp")
            return AccessToken(
                token=token,
                client_id=f"user:{user.id}",
                scopes=scopes,
                expires_at=int(exp) if isinstance(exp, (int, float)) else None,
                subject=user.email,
                claims={
                    "organization_id": org_id,
                    "role": role,
                    "user_id": user.id,
                    "auth_type": "jwt",
                },
            )
        except Exception:
            return None
        finally:
            db.close()


def resolve_caller_context(required_scope: str = "mcp:read", allow_stdio_default: bool = False) -> MCPCallerContext:
    """
    Extracts the verified caller context from MCP auth context and enforces least-privilege scope.
    When running via local stdio transport (without HTTP headers), `allow_stdio_default=True`
    may resolve the configured local primary organization; HTTP requests ALWAYS require a token.
    """
    access_token = get_access_token()
    if access_token is not None:
        claims = access_token.claims or {}
        org_id = claims.get("organization_id")
        if not org_id:
            raise PermissionError("Authenticated token is missing organization scope.")
        scopes = list(access_token.scopes or [])
        if required_scope and required_scope not in scopes:
            raise PermissionError(
                f"Insufficient MCP scope '{required_scope}'. Granted scopes: {', '.join(scopes)}"
            )
        return MCPCallerContext(
            organization_id=org_id,
            subject=access_token.subject or access_token.client_id,
            client_id=access_token.client_id,
            role=str(claims.get("role", "Viewer")),
            scopes=scopes,
            transport="streamable-http",
        )

    if allow_stdio_default:
        db = SessionLocal()
        try:
            org = db.query(Organization).filter(Organization.id == "org-acme-fintech-01").first() or db.query(Organization).first()
            if not org:
                raise PermissionError("No organization initialized in local database.")
            return MCPCallerContext(
                organization_id=org.id,
                subject="local-stdio-operator",
                client_id="stdio-local",
                role="Compliance Officer",
                scopes=ALL_MCP_SCOPES,
                transport="stdio",
            )
        finally:
            db.close()

    raise PermissionError("Authentication required to invoke JurisNova MCP capabilities.")
