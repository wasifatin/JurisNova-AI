import time
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from app.services.document_processor import DocumentProcessor

from app.core.config import settings
from app.models.all_models import WorkerHeartbeat, Organization
from app.core.database import engine, Base, SessionLocal, ensure_schema_columns
from app.db.demo_integrity import seed_integrity_samples
from app.db.seed import seed_database, seed_reference_data
from app.db.governance_seed import seed_governance_data
from app.db.knowledge_seed import seed_justice_knowledge_layer
from app.services.llm_provider import LLMProviderService
from app.mcp.server import create_mcp_http_app

# Routers
from app.api.auth import router as auth_router
from app.api.dashboard import router as dashboard_router
from app.api.documents import router as documents_router
from app.api.regulatory import router as regulatory_router
from app.api.compliance import router as compliance_router
from app.api.risks import router as risks_router
from app.api.remediation import router as remediation_router
from app.api.assistant import router as assistant_router
from app.api.agents import router as agents_router
from app.api.audits import router as audits_router
from app.api.prompts import router as prompts_router
from app.api.evaluations import router as evaluations_router
from app.api.organizations import router as org_router
from app.api.governance import router as governance_router
from app.api.mcp_explorer import router as mcp_explorer_router
from app.api.knowledge_graph import router as kg_router


class DynamicMCPASGIApp:
    """ASGI wrapper allowing fresh StreamableHTTPSessionManager creation per app lifespan."""

    def __init__(self):
        self.inner_app = None

    async def __call__(self, scope, receive, send):
        if self.inner_app is None:
            mcp_server, inner = create_mcp_http_app(enable_http_auth=True, stateless_http=False)
            self.inner_app = inner
        await self.inner_app(scope, receive, send)


mcp_asgi_wrapper = DynamicMCPASGIApp()


@asynccontextmanager
async def lifespan(fastapi_app: FastAPI):
    print("[*] Starting JurisNova AI Justice Intelligence Platform...")
    if settings.OCR_REQUIRED and not DocumentProcessor.ocr_available():
        raise RuntimeError("Missing OCR language data")
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    if settings.production:
        with SessionLocal() as db:
            if db.get(Organization, "org-acme-fintech-01"):
                raise RuntimeError("Use a separate production database without demo data")
    if settings.DEMO_MODE:
        seed_database()
        seed_governance_data()
        seed_integrity_samples()
    else:
        with SessionLocal() as db:
            seed_reference_data(db)
            db.commit()
    seed_justice_knowledge_layer()

    if settings.MCP_ENABLED:
        mcp_server, inner_app = create_mcp_http_app(enable_http_auth=True, stateless_http=False)
        mcp_asgi_wrapper.inner_app = inner_app
        session_manager = getattr(mcp_server._lowlevel_server, "_session_manager", None)
        if session_manager is not None:
            async with session_manager.run():
                print(f"[*] {settings.MCP_SERVER_NAME} Streamable HTTP ready at {settings.MCP_MOUNT_PATH}")
                yield
        else:
            yield
    else:
        yield
    print("[*] JurisNova AI shutdown complete.")


# Initialize FastAPI App
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "JurisNova AI: Evidence-First, Interoperable, Multilingual Justice Intelligence Platform "
        "with Official MCP Server & Multi-Agent LangGraph Orchestration."
    ),
    docs_url=None if settings.production else "/docs",
    redoc_url=None if settings.production else "/redoc",
    openapi_url=None if settings.production else f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers under API v1
api_v1 = settings.API_V1_STR
app.include_router(auth_router, prefix=api_v1)
app.include_router(dashboard_router, prefix=api_v1)
app.include_router(documents_router, prefix=api_v1)
app.include_router(regulatory_router, prefix=api_v1)
app.include_router(compliance_router, prefix=api_v1)
app.include_router(risks_router, prefix=api_v1)
app.include_router(remediation_router, prefix=api_v1)
app.include_router(assistant_router, prefix=api_v1)
app.include_router(agents_router, prefix=api_v1)
app.include_router(audits_router, prefix=api_v1)
app.include_router(prompts_router, prefix=api_v1)
app.include_router(evaluations_router, prefix=api_v1)
app.include_router(org_router, prefix=api_v1)
app.include_router(governance_router, prefix=api_v1)
app.include_router(mcp_explorer_router, prefix=api_v1)
app.include_router(kg_router, prefix=api_v1)


@app.get("/ready")
@app.get("/api/v1/ready")
def readiness():
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
            worker = db.get(WorkerHeartbeat, "index")
            worker_ok = not settings.EXTERNAL_INDEX_WORKER or bool(worker and time.time() - worker.last_seen < 45)
        ocr_ok = DocumentProcessor.ocr_available()
        ready = worker_ok and (ocr_ok or not settings.OCR_REQUIRED)
        return JSONResponse({"ready": ready, "worker": worker_ok, "ocr": ocr_ok},
                            status_code=200 if ready else 503)
    except Exception:
        return JSONResponse({"ready": False}, status_code=503)


@app.get("/api/v1/health")
@app.get("/health")
def health_check():
    runtime = LLMProviderService.get_active_runtime_info()
    return {
        "status": "healthy",
        "service": "JurisNova AI Engine",
        "version": settings.VERSION,
        "demo_mode": settings.DEMO_MODE,
        "environment": settings.ENVIRONMENT,
        "llm_runtime": runtime,
        "mcp_server": {
            "enabled": settings.MCP_ENABLED,
            "name": settings.MCP_SERVER_NAME,
            "transport": "streamable-http",
            "endpoint": settings.MCP_MOUNT_PATH,
        },
    }


@app.get("/")
def root():
    return {
        "project": "JurisNova AI",
        "tagline": "Evidence-First Justice Intelligence. Interoperable. Verifiable.",
        "category": "Legal, Compliance & Trust Technologies",
        "event": "International AI Builders Congress 2026 (Cloud Camp BD)",
        "api_docs": "/docs",
        "health": "/health",
        "mcp_endpoint": settings.MCP_MOUNT_PATH,
    }


# Mount MCP Streamable HTTP Starlette app at root AFTER FastAPI routes
if settings.MCP_ENABLED:
    app.mount("/", mcp_asgi_wrapper)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
