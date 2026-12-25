from sqlalchemy import create_engine, text, inspect
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

# For SQLite, check_same_thread=False is required for FastAPI multithreaded requests
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema_columns():
    """
    Safely adds new nullable/default-valued columns to pre-existing SQLite tables
    so existing databases upgrade cleanly without losing data.
    """
    migrations = {
        "evidence": [
            ("document_sha256", "VARCHAR(64)"),
            ("document_integrity_status", "VARCHAR(32)"),
        ],
        "documents": [
            ("sha256_hash", "VARCHAR(64)"),
            ("hash_algorithm", "VARCHAR(16)"),
            ("integrity_status", "VARCHAR(32) DEFAULT 'NOT VERIFIED'"),
            ("last_verified_at", "TIMESTAMP"),
            ("source_authority_tier", "VARCHAR(64) DEFAULT 'internal_policy'"),
            ("jurisdiction", "VARCHAR(100) DEFAULT 'Bangladesh'"),
            ("language", "VARCHAR(20) DEFAULT 'en'"),
            ("effective_date", "VARCHAR(50)"),
        ],
        "regulatory_sources": [
            ("source_authority_tier", "VARCHAR(64) DEFAULT 'regulation'"),
            ("official_url", "VARCHAR(500)"),
            ("language", "VARCHAR(20) DEFAULT 'en'"),
            ("last_verified_at", "VARCHAR(50)"),
            ("freshness_status", "VARCHAR(50) DEFAULT 'Current'"),
        ],
        "requirements": [
            ("parent_law", "VARCHAR(255)"),
            ("effective_date", "VARCHAR(50)"),
            ("section_ref", "VARCHAR(120)"),
            ("jurisdiction", "VARCHAR(100) DEFAULT 'Bangladesh'"),
            ("title_bn", "VARCHAR(255)"),
            ("description_bn", "TEXT"),
            ("is_official_translation", "BOOLEAN DEFAULT 0"),
            ("operational_indicators", "JSON"),
        ],
    }

    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    with engine.begin() as conn:
        for table_name, cols in migrations.items():
            if table_name not in existing_tables:
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
            for col_name, col_def in cols:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}"))
