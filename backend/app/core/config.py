import os
import secrets
from pathlib import Path
from typing import List, Union
from pydantic import ConfigDict, Field, field_validator, model_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "JurisNova AI"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(48), repr=False)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    ALLOW_DEMO_AUTH_FALLBACK: bool = True

    # Database
    DATABASE_URL: str = "sqlite:///./jurisnova.db"

    # AI & Multi-Agent Engine
    LLM_PROVIDER: str = "gemini"  # "gemini" | "openai" | "local"
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    LLM_MODEL: str = "gemini-2.0-flash"
    OPENAI_MODEL: str = "gpt-4o-mini"
    EMBEDDING_MODEL: str = "text-embedding-004"
    DEMO_MODE: bool = False
    EXTERNAL_INDEX_WORKER: bool = False
    INDEX_LEASE_SECONDS: int = Field(default=600, ge=30)
    TESSDATA_PREFIX: str = str(Path(__file__).resolve().parents[2] / "tessdata")
    OCR_LANGUAGES: str = "eng+ben"
    OCR_REQUIRED: bool = False

    @property
    def production(self):
        return self.ENVIRONMENT.lower() in {"prod", "production"}

    @model_validator(mode="after")
    def validate_runtime(self):
        if self.production:
            if self.DEMO_MODE or self.DEBUG or self.ALLOW_DEMO_AUTH_FALLBACK:
                raise ValueError("Disable demo, demo authentication and debug in production")
            if "SECRET_KEY" not in self.model_fields_set or len(self.SECRET_KEY) < 32 or self.SECRET_KEY.startswith(("jurisnova_", "replace-with-")) or len(set(self.SECRET_KEY)) < 10:
                raise ValueError("Supply a dedicated production signing key")
            if not self.EXTERNAL_INDEX_WORKER or not self.OCR_REQUIRED:
                raise ValueError("Production requires a dedicated worker and OCR")
            if any(not origin.startswith("https://") or "*" in origin for origin in self.CORS_ORIGINS):
                raise ValueError("Use explicit HTTPS origins or an empty list for same-origin deployment")
            providers = {"local": True, "gemini": self.GEMINI_API_KEY.strip(), "openai": self.OPENAI_API_KEY.strip()}
            if not providers.get(self.LLM_PROVIDER.lower()):
                raise ValueError("Select local or supply credentials for the configured provider")
        return self

    # MCP Server & Client Configuration
    MCP_ENABLED: bool = True
    MCP_SERVER_NAME: str = "JurisNova Justice Intelligence MCP Server"
    MCP_MOUNT_PATH: str = "/mcp"
    MCP_SERVER_URL: str = "asgi://local"
    MCP_RATE_LIMIT_PER_MIN: int = 60
    MCP_MAX_REQUEST_BYTES: int = 1048576  # 1 MB
    MCP_TIMEOUT_SECONDS: float = 15.0
    MCP_ALLOWED_HOSTS: Union[List[str], str] = [
        "127.0.0.1:*",
        "localhost:*",
        "[::1]:*",
        "testserver",
        "*.jurisnova.ai",
    ]

    # Storage
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_SIZE_MB: int = 25

    # CORS
    CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ]

    @field_validator("CORS_ORIGINS", "MCP_ALLOWED_HOSTS", mode="before")
    @classmethod
    def assemble_list_setting(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        raise ValueError("Expected a list of origins or hosts")

    model_config = ConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="allow",
    )


settings = Settings()

# Ensure uploads directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
