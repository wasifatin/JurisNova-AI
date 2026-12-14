# JurisNova AI — Competition Final Live Demo Script (26 December 2026)

**Total Runtime:** ~4 minutes | **Mode:** Deterministic & Reliable (zero external API failure risk)

---

## Opening (30 sec)
> "Most AI legal tools are black-box chatbots that invent citations and cannot interoperate with enterprise systems. **JurisNova AI** is an evidence-first, multilingual, MCP-interoperable Justice Intelligence Platform."

## Act 1 — The Problem & Multi-Jurisdiction Knowledge (`/regulatory`, 45 sec)
1. Open `/regulatory`.
2. Click **Bangladesh**, **European Union**, **United Kingdom**, and **United States** tabs.
3. Highlight **Source Authority Tiers** (`Government Circular`, `Binding Legislation`), **Effective Dates**, and the **Cross-Jurisdiction Conflict Alert** (`CONF-BD-EU-01`: Bangladesh Bank 6-year log retention vs. GDPR Art. 17 Erasure).
4. Toggle **"Show বাংলা Translations"** and point out the explicit **Unofficial Translation** badge preserving original-text authority.

## Act 2 — 8-Stage Multi-Agent Investigation & MCP Self-Consumption (`/compliance/analyze`, 60 sec)
1. Open `/compliance/analyze`.
2. Select `"Data Retention & Audit Log Archival"` vs. `"Bangladesh Bank ICT Security Guidelines v3.0"` and click **Execute Multi-Agent Investigation**.
3. Walk through the 8 stages as they execute—specifically Stage 3 (**Evidence Retrieval Agent invoking `/mcp`**), Stage 4 (**Legal Reasoning distinguishing policy intent vs. operational WORM proof**), Stage 7 (**Independent Adversarial Verifier**), and Stage 8 (**Human Review Gate**).
4. Inspect the **Model & MCP Transparency** panel (`deterministic_fallback` vs `live_llm`, `MCP Calls: 1`) and click **Approve Finding** to show human sign-off.

## Act 3 — Interoperability Proof: External MCP Client (`/mcp` + Terminal, 60 sec)
1. In a live terminal, run:
   ```powershell
   cd backend
   $env:PYTHONPATH="."
   .\.venv\Scripts\python.exe scripts/run_mcp_demo.py --self-hosted
   ```
2. Point out real Streamable HTTP session creation, discovery of **9 tools / 4 resources / 5 prompts**, real evidence retrieval, and **rejection of a fabricated citation** (`Section 888` -> `Unverified`).
3. Switch to `/mcp` in the browser to show the live invocation audit ledger updated with the tool calls, plus interactive tool testing and scoped `jn_mcp_...` key issuance.

## Act 4 — Justice Knowledge Graph & Reproducible Benchmarks (`/knowledge-graph` + Closing, 45 sec)
1. Open `/knowledge-graph` and filter by `Verified` vs. `AI-Inferred` edges to show full provenance from `Regulation → Obligation → Policy → Evidence → Finding → Risk → Remediation`.
2. Mention the non-circular 50-scenario evaluation benchmark (`pytest` + `EvaluationBenchmark.run_benchmark()`), honest limitations (`KNOWN_LIMITATIONS.md`), and SaaS + MCP ecosystem path (`BUSINESS_MODEL.md`).
3. **Closing:** "JurisNova doesn't replace human judgment—it grounds every legal insight in verifiable evidence, exposes it over open MCP standards, and keeps humans in control."
