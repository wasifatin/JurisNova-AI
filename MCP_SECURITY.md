# JurisNova MCP Security Specification

## 1. Authentication & Authorization
- **Mandatory Bearer Authentication on HTTP Transport:** `JurisNovaMCPTokenVerifier` (`backend/app/mcp/auth.py`) validates every request to `/mcp` using either a signed HS256 JWT or a SHA-256 hashed scoped MCP API key (`jn_mcp_...`). Missing, expired, or invalid tokens return HTTP `401 Unauthorized` — no anonymous fallback exists on `/mcp`.
- **Organization-Level Tenant Isolation:** Verified tokens bind every MCP session to a single `organization_id`. Tools (`search_legal_evidence`, `verify_legal_citation`, `verify_ai_finding`) and resources (`jurisnova://evidence/{document_id}`) filter queries strictly by `organization_id`.
- **Least-Privilege Scopes:**
  - `mcp:read`: `search_legal_evidence`, `verify_legal_citation`, `get_regulatory_requirements`, `verify_ai_finding`, `get_evaluation_metrics`, all resources/prompts.
  - `mcp:analyze`: `analyze_compliance_gap`, `assess_legal_risk`, `generate_remediation_plan`.
  - `mcp:evaluate`: `run_evaluation_benchmark`.
  - Viewer-tier tokens are denied `mcp:analyze` and `mcp:evaluate` calls.

## 2. Input Validation, Limits & Abuse Controls
- **Request Body Size Cap:** `max_request_body_size` defaults to `1048576` bytes (1 MB).
- **DNS Rebinding Protection:** `TransportSecuritySettings` restricts allowed `Host` headers (`127.0.0.1:*`, `localhost:*`, `[::1]:*`, configured domains).
- **Parameter Bounds:** String inputs enforce explicit length ceilings (`validate_text_input`); numeric parameters (`top_k`) enforce strict integer ranges (`1..20`).
- **Sliding-Window Rate Limiting:** `MCPSecurityRateLimiter` enforces `MCP_RATE_LIMIT_PER_MIN` (default `60` calls / 60s per organization-client key).
- **Execution Timeouts:** All async tool executions run inside `asyncio.wait_for(..., timeout=settings.MCP_TIMEOUT_SECONDS)`.

## 3. Prompt Injection & Data Exposure Defenses
- **Input & Corpus Sanitization:** `RAGEngine.detect_prompt_injection()` and `sanitize_untrusted_text()` strip zero-width smuggling characters (`\u200B-\u200D\uFEFF`), neutralise instruction-override directives, and escape `<script>` / `javascript:` payloads before text reaches reasoning pipelines or callers.
- **No Raw DB / Secret Exposure:** MCP exposes zero raw SQL endpoints, zero file-system paths outside sanitized chunk contents, and zero API keys, password hashes, or system prompts.
- **Safe Error Serialization:** `safe_error_payload()` maps internal exceptions to bounded, non-leaky codes (`UNAUTHORIZED`, `RATE_LIMITED`, `INVALID_INPUT`, `TIMEOUT`, `EXECUTION_ERROR`).
- **Persistent Audit Trail:** Every tool, resource, and prompt invocation (success, denied, or error) is logged to `mcp_invocation_logs` with PII-redacted summaries.
