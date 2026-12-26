# JurisNova Justice Intelligence MCP Architecture

**Protocol:** Model Context Protocol (MCP) via official `mcp` Python SDK (`mcp>=2.0.0`, tested on `mcp==2.3.0`)  
**Server Name:** `JurisNova Justice Intelligence MCP Server`  
**Primary Transport:** Streamable HTTP (`POST /mcp`, `GET /mcp`, `DELETE /mcp`)  
**Local Development Transport:** Stdio (`python -m app.mcp.stdio_server`)

---

## 1. Architectural Overview

JurisNova exposes its evidence-first legal retrieval, citation verification, compliance gap analysis, risk scoring, remediation planning, and evaluation capabilities through a genuine MCP server (`backend/app/mcp/server.py`) mounted inside the FastAPI application (`backend/main.py`). Simultaneously, the JurisNova backend embeds a real MCP client (`JurisNovaMCPClient` in `backend/app/mcp/client.py` using `mcp.client.streamable_http.streamable_http_client` and `mcp.ClientSession`) so both external MCP agents and JurisNova's own 8-stage LangGraph workflow consume the same standardized protocol surface.

```
External MCP Clients (Claude / IDE / CLI)       JurisNova LangGraph & Explorer UI
                 │                                              │
                 └───────────────┬──────────────────────────────┘
                                 │ Streamable HTTP (/mcp) + Bearer Auth
                                 ▼
              ┌─────────────────────────────────────┐
              │  JurisNovaMCPTokenVerifier          │
              │  (JWT / Scoped jn_mcp_ API Key)     │
              └──────────────────┬──────────────────┘
                                 │ Authenticated Caller Context
                                 ▼
              ┌─────────────────────────────────────┐
              │  JurisNova Justice Intelligence     │
              │  MCPServer (Official MCP SDK)       │
              │  • 9 Tools • 4 Resources • 5 Prompts│
              │  • Rate Limiter • Injection Guard   │
              │  • Timeout Guard • Audit Logger     │
              └──────────────────┬──────────────────┘
                                 │
                                 ▼
           RAGEngine • LegalReasoningEngine • Knowledge Graph • DB
```

---

## 2. Registered MCP Tools (9)

### Legal Intelligence
1. `search_legal_evidence(query, jurisdiction="All", source_type="all", top_k=5)` — Hybrid vector + BM25 + reranked search across authorized regulations and org-scoped documents.
2. `verify_legal_citation(citation_text, req_code="", document_id="")` — Anchors claimed citations against primary corpus text; returns existence, exact reference, confidence, and uncertainty warnings.
3. `get_regulatory_requirements(jurisdiction="All", source_code="", domain="")` — Queries multi-jurisdiction obligations (Bangladesh, EU, UK, US, Global) and cross-jurisdiction conflict notices.

### Compliance Intelligence
4. `analyze_compliance_gap(policy_text, req_code="", jurisdiction="All")` — Evaluates policy statements vs. operational enforcement proof with requirement decomposition and contradiction detection.
5. `assess_legal_risk(finding_summary, compliance_status, regulatory_severity="High", operational_exposure="Standard")` — Transparent 1–5 Likelihood × Impact scoring.
6. `generate_remediation_plan(affected_requirement, supporting_evidence, severity="High", gap_summary="")` — Actionable tasks with ownership, SLA timeframe, and `human_approval_required=True`.
7. `verify_ai_finding(finding_claim, cited_excerpt, req_code="", document_id="", claimed_jurisdiction="")` — Independent adversarial check against primary chunks and jurisdiction alignment.

### Evaluation
8. `run_evaluation_benchmark()` — Executes the 50-scenario non-circular evaluation suite (`mcp:evaluate` scope).
9. `get_evaluation_metrics()` — Returns latest measured benchmark metrics without exposing tenant records.

---

## 3. Registered MCP Resources (4) & Prompts (5)

- **Resources:**
  - `jurisnova://regulations/catalog`
  - `jurisnova://evidence/{document_id}` (strictly scoped to caller's `organization_id`)
  - `jurisnova://evaluations/latest`
  - `jurisnova://governance/methodology`
- **Prompts:**
  - `legal_research_workflow`
  - `citation_verification_workflow`
  - `compliance_investigation_workflow`
  - `risk_assessment_workflow`
  - `evidence_review_workflow`
