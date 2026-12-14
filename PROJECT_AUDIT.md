# JurisNova AI — Project Audit Report (Phase 0 Baseline)

**Audit Date:** 2026-12-14  
**Scope:** Full-stack inspection of `JurisNova-AI-main` repository prior to Phase 1–12 enhancements.  
**Target Event:** International AI Builders Congress (Cloud Camp BD) — Final on 26 December 2026.

---

## 1. Executive Summary

JurisNova AI has a well-organized FastAPI + SQLAlchemy + LangGraph backend and a rich Next.js 14 (App Router) + Tailwind CSS frontend covering both Enterprise Compliance (GRC) and Public Sector Governance (Dhaka City Services Authority synthetic twin). However, deep code inspection and baseline test execution revealed **material gaps** between what is documented and what is genuinely executed at runtime:

- **No MCP Server or Client:** Zero Model Context Protocol (`mcp`) integration exists anywhere in the repo.
- **Trivial / Circular Verification & Evaluation:**
  - `independent_verification_node` in `backend/app/agents/workflow.py` calls `RAGEngine.verify_citation(excerpt[:100], excerpt)` — comparing a prefix of an excerpt against itself rather than against primary database chunks or regulatory authority metadata.
  - `EvaluationBenchmark.run_benchmark()` in `backend/app/evaluation/benchmark.py` compares `query` against `target_doc + " " + query`, verifies `sc["query"][:20]` against `sc["query"]`, tests gap detection with an inline `if/else` over synthetic booleans, and returns hardcoded `token_usage_avg = 2840`, `cost_per_assessment_usd = 0.0042`, and `max(45, ...)` latency.
- **No Live LLM Provider Abstraction:** `settings.GEMINI_API_KEY` is only used inside `EmbeddingService.generate_embedding()`. The LangGraph pipeline (`workflow.py`) and Governance Assistant (`assistant.py`) never invoke an LLM; they run deterministic cosine-similarity matching and hardcoded template strings, without clearly surfacing `offline_fallback` vs `live_inference` metadata.
- **Frontend Client-Side Fallbacks Masking Backend Gaps:** Both `frontend/src/app/compliance/analyze/page.tsx` (`synthesizeMultiAgentInvestigation`) and `frontend/src/app/assistant/page.tsx` (`synthesizeGroundingResponse`) contain large hardcoded client-side synthesizers that mask backend failures or return canned responses.
- **Authentication & Multi-Tenancy Weaknesses:**
  - `backend/app/api/deps.py` (`get_current_user`) silently falls back to `fatinwasi321@jurisnova.ai` whenever no Bearer token is provided **or even when an invalid/expired token is sent**.
  - `frontend/src/context/AuthContext.tsx` accepts arbitrary credentials in offline fallback and mints `mock-jwt-token-*` strings.
  - `backend/app/api/regulatory.py` and `backend/app/api/evaluations.py` do not enforce authentication or organization scoping consistently.
- **Baseline Build & Dependency Gaps:**
  - `backend/requirements.txt` omits `email-validator` (required by `pydantic.EmailStr` in `app/schemas/schemas.py`).
  - Running `pytest -v` in `backend/` out-of-the-box failed `2/8` tests (`test_dashboard_stats`, `test_regulatory_sources`) with `sqlite3.OperationalError: no such table: users` because `tests/test_all.py` creates `TestClient(app)` at module scope without entering its lifespan context (`with TestClient(app) as client:`), and `backend/jurisnova.db` is uninitialized when run from `backend/`.

---

## 2. Repository Inventory: Documented vs. Implemented

| Area | Documented Claim | Actual Implementation Status | Gap / Finding |
|:---|:---|:---|:---|
| **FastAPI Backend** | Modular REST API (`/api/v1/...`) | **Implemented** across 14 routers (`auth`, `dashboard`, `documents`, `regulatory`, `compliance`, `risks`, `remediation`, `assistant`, `agents`, `audits`, `prompts`, `evaluations`, `organizations`, `governance`) | Uses deprecated `@app.on_event("startup")`; `deps.py` auth bypass fallback |
| **Database & Models** | SQLite / PostgreSQL + pgvector, multi-tenant models | **Implemented** in `all_models.py` (16 tables) & `governance_models.py` (11 tables) | No knowledge graph tables, no MCP audit/client tables, no jurisdiction source authority/freshness fields |
| **Document Ingestion** | PyMuPDF + python-docx + sliding window chunking | **Implemented** in `DocumentProcessor` (`pdf`, `docx`, `txt/md/csv`) | `uploads` path uses `os.times().elapsed` (can collide); lacks upload size enforcement in endpoint; lacks source authority tagging & bilingual metadata |
| **RAG Engine** | Hybrid vector + keyword search, prompt injection defense, citation verification | **Partially Implemented** in `RAGEngine` & `EmbeddingService` | 384-dim local n-gram hashing works; `hybrid_search` lacks jurisdiction/authority/version filtering and reranking; `PROMPT_INJECTION_PATTERNS` only covers 7 regexes; `verify_citation` doesn't fetch authoritative chunks in LangGraph |
| **LangGraph Pipeline** | 6-agent StateGraph + Human Review Gate | **Partially Implemented** in `backend/app/agents/workflow.py` | Compiles and runs `StateGraph`, but `control_mapping_node` uses pure cosine similarity thresholds (`0.70`/`0.45`) with no requirement decomposition, operational check, or LLM reasoning; `independent_verification_node` checks `excerpt[:100]` against `excerpt` |
| **Governance Assistant** | Grounded conversational copilot (EN & বাংলা) | **Partially Implemented** in `assistant.py` | Branches on keyword list to 4 hardcoded Dhaka governance templates (`Case A–D`), then falls back to `RAGEngine` with generic template answer (`CONFIDENCE: 94%` hardcoded!) |
| **Evaluation Suite** | 40-scenario deterministic benchmark | **Stubbed / Circular** in `benchmark.py` | Retrieval, citation, and gap metrics test trivial tautologies; token usage and cost are hardcoded literals |
| **Security & RBAC** | 6-role RBAC, JWT, multi-tenant isolation | **Partially Implemented** | Roles exist on `User` and `OrganizationMember`, but API endpoints do NOT enforce RBAC permissions (e.g., Viewer can call `approve` or `investigate`); `get_current_user` silently logs in as Compliance Officer |
| **Frontend (Next.js 14)** | 20+ routes, Hemla "Green To Heart" theme, EN/বাংলা switcher | **Implemented** (`npx tsc --noEmit` passes with 0 errors) | Missing MCP Explorer, Knowledge Graph UI, Evidence Explorer/Citation Inspector depth, Model Transparency badges; `analyze` and `assistant` have heavy hardcoded mock fallbacks |
| **MCP Ecosystem** | Not yet in baseline | **Not Implemented** | Phase 2 deliverable |

---

## 3. Baseline Test & Build Results

Executed on **2026-12-14** in `backend/.venv` (Python 3.13.5) and `frontend/` (Node v24.19.0):

1. **`pytest` initial collection:** Failed with `ModuleNotFoundError: No module named 'email_validator'` (missing from `requirements.txt`).
2. **`pytest -v` after installing `email-validator` (`backend/tests/test_all.py`):**
   - **6 passed:** `test_health_endpoint`, `test_embedding_and_cosine`, `test_prompt_injection_defense`, `test_citation_verification`, `test_evaluation_benchmark_execution`, `test_pdf_report_generation`.
   - **2 failed:** `test_dashboard_stats`, `test_regulatory_sources` — `sqlite3.OperationalError: no such table: users` because `TestClient(app)` was not invoked as a context manager to trigger startup table creation/seeding.
3. **`npx tsc --noEmit` in `frontend/`:**
   - **0 errors** (Exit code 0).

---

## 4. Technical Debt & Security Priorities to Resolve

1. **Eliminate circular verification and hardcoded evaluation metrics** — replace with genuine ground-truth corpus retrieval, real token/latency measurement, and independent chunk-to-claim verification.
2. **Harden authentication & RBAC** — fix `get_current_user` so invalid/expired tokens always return `401`, gate demo-fallback explicitly behind `ALLOW_DEMO_AUTH_FALLBACK` (or explicit header/dev mode) while enforcing strict Bearer/API-key auth on MCP and RBAC on write/approval endpoints.
3. **Separate legal information vs. decision support vs. formal legal advice** — enforce explicit disclaimers, authority tiers (binding legislation vs. regulation vs. circular vs. guidance vs. internal policy), and human authorization gates across API, MCP, and UI.
4. **Build real MCP Server & Client** using the official `mcp` v2.3.0 Python SDK with Streamable HTTP transport, structured schemas, resources, prompts, auth, rate limiting, and audit logging.
5. **Upgrade AI Core & Justice Knowledge Layer** — genuine LLM provider abstraction with transparent live-vs-fallback reporting, decomposed legal reasoning, multi-jurisdiction registry (Bangladesh, UK, EU, US), bilingual English/বাংলা support with official vs. unofficial translation tagging, and a provenance-preserving Justice Knowledge Graph.
