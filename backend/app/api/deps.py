from typing import Callable, Iterable, Optional
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.all_models import User, Organization, OrganizationMember

security_scheme = HTTPBearer(auto_error=False)

PRIVILEGED_ROLES = {
    "Super Administrator",
    "Organization Administrator",
    "Compliance Officer",
}


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    # If an Authorization header was explicitly supplied, it MUST be valid (never fall back on bad tokens)
    if credentials is not None:
        user_id = decode_access_token(credentials.credentials)
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token",
            )
        user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authenticated user account not found or inactive",
            )
        return user

    # Controlled demo fallback only when no credentials were sent and demo fallback is enabled
    if settings.ALLOW_DEMO_AUTH_FALLBACK:
        fallback_user = db.query(User).filter(User.email == "fatinwasi321@jurisnova.ai").first()
        if not fallback_user:
            fallback_user = db.query(User).first()
        if fallback_user:
            return fallback_user

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication credentials required",
    )


def get_current_org(
    current_user: User = Depends(get_current_user),
    x_organization_id: Optional[str] = Header(default=None, alias="X-Organization-Id"),
    db: Session = Depends(get_db),
) -> Organization:
    if x_organization_id:
        membership = (
            db.query(OrganizationMember)
            .filter(
                OrganizationMember.user_id == current_user.id,
                OrganizationMember.organization_id == x_organization_id,
            )
            .first()
        )
        if not membership and current_user.system_role != "Super Administrator":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied for requested organization context",
            )
        org = db.query(Organization).filter(Organization.id == x_organization_id).first()
        if org:
            return org
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    if current_user.memberships:
        return current_user.memberships[0].organization

    org = db.query(Organization).first()
    if org:
        return org

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Organization context not found",
    )


def require_roles(allowed_roles: Iterable[str]) -> Callable:
    allowed = set(allowed_roles)

    def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.system_role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient role privileges. Required one of: {', '.join(sorted(allowed))}",
            )
        return current_user

    return _role_guard
