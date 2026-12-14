import asyncio
import threading
import time
from collections import defaultdict, deque
from typing import Any, Callable, Coroutine, Deque, Dict, Optional, TypeVar
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.all_models import MCPInvocationLog
from app.services.rag_engine import RAGEngine

T = TypeVar("T")


class MCPRateLimitError(Exception):
    pass


class MCPInputValidationError(ValueError):
    pass


class MCPSecurityRateLimiter:
    """Thread-safe sliding-window rate limiter keyed by client/organization."""

    def __init__(self, max_requests_per_minute: int = 60):
        self.max_requests = max_requests_per_minute
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check_and_consume(self, key: str, limit_override: Optional[int] = None) -> None:
        limit = limit_override if limit_override is not None else self.max_requests
        now = time.monotonic()
        cutoff = now - 60.0
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                raise MCPRateLimitError(
                    f"Rate limit exceeded ({limit} requests per 60s). Please retry shortly."
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


mcp_rate_limiter = MCPSecurityRateLimiter(max_requests_per_minute=settings.MCP_RATE_LIMIT_PER_MIN)


def validate_text_input(value: str, field_name: str, max_len: int = 4000, allow_empty: bool = False) -> str:
    if value is None:
        if allow_empty:
            return ""
        raise MCPInputValidationError(f"Field '{field_name}' is required.")
    if not isinstance(value, str):
        raise MCPInputValidationError(f"Field '{field_name}' must be a string.")
    stripped = value.strip()
    if not stripped and not allow_empty:
        raise MCPInputValidationError(f"Field '{field_name}' must not be empty.")
    if len(stripped) > max_len:
        raise MCPInputValidationError(f"Field '{field_name}' exceeds maximum length of {max_len} characters.")

    has_injection, _ = RAGEngine.detect_prompt_injection(stripped)
    if has_injection:
        # Neutralize untrusted override instructions while keeping auditability
        return RAGEngine.sanitize_untrusted_text(stripped)
    return stripped


def validate_int_range(value: int, field_name: str, minimum: int, maximum: int) -> int:
    if not isinstance(value, int) or isinstance(value, bool):
        raise MCPInputValidationError(f"Field '{field_name}' must be an integer.")
    if value < minimum or value > maximum:
        raise MCPInputValidationError(f"Field '{field_name}' must be between {minimum} and {maximum}.")
    return value


def safe_error_payload(error: Exception) -> Dict[str, Any]:
    """Produces a clean, non-leaky error payload with no secrets or stack traces."""
    if isinstance(error, PermissionError):
        code = "UNAUTHORIZED"
        msg = str(error)
    elif isinstance(error, MCPRateLimitError):
        code = "RATE_LIMITED"
        msg = str(error)
    elif isinstance(error, MCPInputValidationError):
        code = "INVALID_INPUT"
        msg = str(error)
    elif isinstance(error, asyncio.TimeoutError):
        code = "TIMEOUT"
        msg = f"Operation exceeded {settings.MCP_TIMEOUT_SECONDS}s execution limit."
    else:
        code = "EXECUTION_ERROR"
        msg = "Unable to complete MCP operation safely. Check server diagnostics."
    return {"error": True, "error_code": code, "message": msg}


def record_mcp_audit(
    organization_id: Optional[str],
    client_id: str,
    actor_subject: Optional[str],
    transport: str,
    operation_type: str,
    target_name: str,
    status: str,
    latency_ms: int,
    request_summary: Optional[Dict[str, Any]] = None,
    error_message: Optional[str] = None,
) -> None:
    db = SessionLocal()
    try:
        safe_summary = {
            k: RAGEngine.redact_pii(str(v))[:180]
            for k, v in (request_summary or {}).items()
        }
        entry = MCPInvocationLog(
            organization_id=organization_id,
            client_id=client_id[:120],
            actor_subject=actor_subject[:250] if actor_subject else None,
            transport=transport,
            operation_type=operation_type,
            target_name=target_name[:200],
            status=status,
            latency_ms=max(0, int(latency_ms)),
            request_summary=safe_summary,
            error_message=RAGEngine.redact_pii(error_message)[:500] if error_message else None,
        )
        db.add(entry)
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


async def run_with_timeout(coro: Coroutine[Any, Any, T], timeout_seconds: Optional[float] = None) -> T:
    timeout = timeout_seconds or settings.MCP_TIMEOUT_SECONDS
    return await asyncio.wait_for(coro, timeout=timeout)
