# JurisNova AI — Updated System Architecture

**Version:** 2.0 (Justice Intelligence & MCP Interoperability Release)  
**Target Event:** International AI Builders Congress 2026 (Cloud Camp BD)

---

## 1. Architectural Vision

JurisNova AI evolves from a standalone GRC prototype into an **evidence-first, interoperable, multilingual Justice Intelligence Platform** built on five decoupled layers:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                     PRESENTATION & INTEROPERABILITY LAYER                  │
│   Next.js 14 App Router (EN / বাংলা)         External MCP Clients          │
│   • Investigation Lab & Evidence Explorer    • Claude / IDE / CLI Agents   │
│   • MCP Explorer (/mcp) & Knowledge Graph    • Institutional Gateways      │
└─────────────────────────┬─────────────────────────────────┬────────────────┘
                          │ REST + JWT                      │ MCP Streamable HTTP
                          ▼                                 ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                     FASTAPI + OFFICIAL MCP SERVER GATEWAY                  │
│   • FastAPI REST API (/api/v1/*) with RBAC & Tenant Isolation              │
│   • JurisNova Justice Intelligence MCP Server (/mcp) via `mcp` Python SDK  │
│   • Internal MCP Client Bridge (backend invokes its own MCP server)        │
│   • Bearer Token / API Key Auth • Rate Limiter • Request Size Guard        │
└─────────────────────────┬─────────────────────────────────┬────────────────┘
                          │                                 │
                          ▼                                 ▼
┌────────────────────────────────────┐   ┌───────────────────────────────────┐
│     EVIDENCE-FIRST RAG & JKL       │   │   8-STAGE LANGGRAPH AI CORE       │
│ • Hybrid Vector + BM25-style Search│   │ 1. Document Intelligence          │
│ • Authority & Jurisdiction Filters │   │ 2. Legal & Regulatory Research    │
│ • Reranking & Confidence Calibration│  │ 3. Evidence Retrieval (via MCP)   │
│ • Prompt Injection Defense         │   │ 4. Legal Reasoning & Mapping      │
│ • Jurisdiction Registry (BD/UK/EU/US)│ │ 5. Risk Assessment (1-5 Matrix)   │
│ • Bilingual (EN/বাংলা) Provenance  │   │ 6. Remediation Planning           │
└─────────────────────────┬──────────┘   │ 7. Independent Adversarial Verifier│
                          │              │ 8. Human Review & Auth Gate       │
                          │              └──────────────────┬────────────────┘
                          └────────────────┬────────────────┘
                                           ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                PERSISTENCE & JUSTICE KNOWLEDGE GRAPH LAYER                 │
│   SQLAlchemy (SQLite Dev / PostgreSQL + pgvector Prod)                     │
│   • Multi-Tenant GRC Tables  • Justice Knowledge Graph (`kg_nodes`/`edges`)│
│   • MCP Invocation & Audit Logs  • SHA-256 Tamper-Evident Ledger           │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Architectural Upgrades

### 2.1 Official Model Context Protocol (MCP) Integration
- Built using the official `mcp` Python SDK (`MCPServer` + Streamable HTTP transport mounted at `/mcp`, plus stdio entrypoint for local desktop clients).
- Exposes **9 tools** (Legal Intelligence, Compliance Intelligence, Evaluation), **4 authorized resources** (`jurisnova://...`), and **5 structured prompts**.
- Security: Bearer token / scoped MCP token authentication tied to `organization_id` and `role`, strict Pydantic input validation, request size limits, timeouts, sliding-window rate limiting, prompt-injection sanitization, and `MCPAuditLog` persistence.
- Self-consuming architecture: JurisNova's AI workflows include a real `JurisNovaMCPClient` using `mcp.client.streamable_http.streamable_http_client` + `ClientSession` to discover and invoke tools over the MCP protocol.

### 2.2 Upgraded Multi-Agent Pipeline & Model Transparency
- **8-Stage Pipeline** preserving all existing `AgentRun`/`AgentMessage` tracing while adding explicit **Evidence Retrieval** and **Legal Reasoning Decomposition** (policy existence vs. operational enforcement, contradiction detection, missing-evidence classification, uncertainty tiering).
- **LLM Provider Abstraction** (`app/services/llm_provider.py`): cleanly supports `gemini`, `openai`, and `local_deterministic` modes, reporting active provider, model name, inference mode (`live_llm` vs `deterministic_fallback`), real token counts, and measured latency.
- **Non-Circular Independent Verification**: validates every claim directly against persisted `DocumentChunk` records, source authority tier, jurisdiction match, and regulatory freshness.

### 2.3 Justice Knowledge Layer & Provenance Knowledge Graph
- **Jurisdiction Registry:** Modular support for **Bangladesh**, **United Kingdom**, **European Union**, and **United States**, distinguishing source authority (`binding_legislation`, `regulation`, `government_circular`, `official_guidance`, `secondary_commentary`, `internal_policy`), effective dates, and statutory conflicts.
- **Multilingual Trust:** English and বাংলা responses/records explicitly distinguish authoritative original text from unofficial AI-assisted translations.
- **Justice Knowledge Graph:** Relational graph (`kg_nodes`, `kg_edges`) preserving edge provenance (`verified` vs `ai_inferred`) across `Regulation → Provision → Obligation → Policy → Evidence → Finding → Risk → Remediation`.
