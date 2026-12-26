from datetime import timedelta
import uuid
from app.core.config import settings
from fastapi import Request, APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token
from app.models.all_models import AuditLog, User, Organization, OrganizationMember
from app.schemas.schemas import Token, LoginRequest, RegisterRequest, UserResponse
from app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

def record_access(db, user, org_id, http_request, action):
    # Shared demos must not publish a visitor's email or network address.
    if not org_id:
        return
    failed = action == "LOGIN_FAILED"
    db.add(AuditLog(
        organization_id=org_id,
        user_id=None if failed else user.id,
        user_email=None if settings.DEMO_MODE or failed else user.email,
        action=action,
        resource_type="Account",
        resource_id=user.id,
        ip_address="Hidden" if settings.DEMO_MODE else (
            http_request.client.host if http_request.client else "Unknown"
        ),
        details={"method": "password", "outcome": "denied" if failed else "success"},
    ))


@router.post("/login", response_model=Token)
def login(request: LoginRequest, http_request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.hashed_password):
        if user and user.memberships:
            record_access(db, user, user.memberships[0].organization_id, http_request, "LOGIN_FAILED")
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )
    if not user.is_active:
        if user.memberships:
            record_access(db, user, user.memberships[0].organization_id, http_request, "LOGIN_FAILED")
            db.commit()
        raise HTTPException(status_code=400, detail="Inactive user account")

    org_id = user.memberships[0].organization_id if user.memberships else None
    org_name = user.memberships[0].organization.name if user.memberships else "Default Org"
    record_access(db, user, org_id, http_request, "LOGIN_SUCCESS")
    db.commit()
    access_token = create_access_token(subject=user.id, extra_claims={"org_id": org_id} if org_id else None)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "system_role": user.system_role,
            "organization_id": org_id,
            "organization_name": org_name
        }
    }

@router.post("/register", response_model=Token)
def register(request: RegisterRequest, http_request: Request, db: Session = Depends(get_db)):
    if len(request.password) < 8 or len(request.password.encode("utf-8")) > 72:
        raise HTTPException(status_code=422, detail="Use at least 8 characters and at most 72 UTF-8 bytes")
    existing = db.query(User).filter(User.email == request.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already registered")

    # Self-service accounts get a separate workspace outside the shared demo.
    org = db.query(Organization).first() if settings.DEMO_MODE else None
    if request.system_role not in ("Compliance Officer", "Organization Administrator", "Risk Analyst", "Auditor"):
        raise HTTPException(status_code=422, detail="Unsupported initial role")
    if not org:
        org = Organization(
            name=request.organization_name or "Acme Governance Corp",
            slug="org-" + uuid.uuid4().hex,
            jurisdiction="Bangladesh & Global",
            industry="Trust Technologies"
        )
        db.add(org)
        db.flush()

    new_user = User(
        email=request.email,
        hashed_password=get_password_hash(request.password),
        full_name=request.full_name,
        system_role=request.system_role or "Compliance Officer"
    )
    db.add(new_user)
    db.flush()

    membership = OrganizationMember(
        user_id=new_user.id,
        organization_id=org.id,
        role=new_user.system_role
    )
    db.add(membership)
    record_access(db, new_user, org.id, http_request, "ACCOUNT_REGISTERED")
    db.commit()

    access_token = create_access_token(subject=new_user.id, extra_claims={"org_id": org.id})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "system_role": new_user.system_role,
            "organization_id": org.id,
            "organization_name": org.name
        }
    }

@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user
