import os
from typing import List, Union
from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "JurisNova AI"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = "jurisnova_super_secret_jwt_encryption_key_ai_builders_2026_governanceiq"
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
    DEMO_MODE: bool = True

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
        return ["*"]

    model_config = ConfigDict(
        env_file=".env",
        case_sensitive=True,
        extra="allow",
    )


settings = Settings()

# Ensure uploads directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
