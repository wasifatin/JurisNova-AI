"""
Local stdio entrypoint for the JurisNova Justice Intelligence MCP Server.
Run from `backend/`:
    python -m app.mcp.stdio_server
"""
from app.core.database import Base, engine, ensure_schema_columns
from app.db.seed import seed_database
from app.db.governance_seed import seed_governance_data
from app.db.knowledge_seed import seed_justice_knowledge_layer
from app.mcp.server import build_jurisnova_mcp_server


def main() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    seed_database()
    seed_governance_data()
    seed_justice_knowledge_layer()

    server = build_jurisnova_mcp_server(enable_http_auth=False, allow_stdio_default=True)
    server.run(transport="stdio")


if __name__ == "__main__":
    main()
