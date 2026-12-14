# Known Limitations & Engineering Transparency
## JurisNova AI — Honest Engineering Boundaries

---

## 1. Current Technical & Operational Limitations

1. **Scanned Image-Only PDFs (No OCR):**
   `DocumentProcessor` uses `PyMuPDF` (`pymupdf`) and `python-docx` for native text extraction. Purely rasterized scanned PDFs without an embedded text layer yield minimal or empty text until an OCR pipeline (e.g., Tesseract or Cloud Vision) is added.
2. **Offline Deterministic Mode vs. Live LLM Inference:**
   When `DEMO_MODE=True` or external LLM API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`) are not configured, JurisNova operates in `deterministic_fallback` mode using 384-dimensional sub-word semantic hashing, BM25-weighted keyword scoring, and rule-based legal decomposition. Token usage is honestly reported as `0` in this mode, and `/health` + UI badges explicitly display `deterministic_fallback`.
3. **Static Policy Proof vs. Runtime Telemetry:**
   The compliance engine evaluates ingested policies and procedures. A policy stating an engineering control (e.g., MFA or WORM) is distinguished from operational indicators in text, but full runtime verification still requires live infrastructure log sampling (SIEM/CloudTrail connectors are planned post-competition).
4. **Cross-Jurisdiction Legal Conflicts & Unofficial Translations:**
   Where jurisdictions conflict (e.g., Bangladesh Bank 6-year log retention vs. GDPR Article 17 erasure), JurisNova flags the conflict and defers to qualified human legal counsel. All বাংলা translations of regulatory provisions are currently marked `is_official_translation=False` ("Unofficial translation; original English/statutory text remains authoritative").
5. **Synthetic Public-Sector Governance Dataset & Pre-Commercial Status:**
   The Dhaka City Services Authority Governance Twin uses synthetic demonstration data (`1,500` complaints, `20` projects, `15` procurements). All business pricing and market assumptions in `BUSINESS_MODEL.md` are planning assumptions, not realized customers or revenue.
6. **Non-Provision of Formal Legal Advice:**
   JurisNova AI provides evidence-first legal information and compliance decision support only. It never issues binding legal determinations, guilt verdicts, or autonomous compliance certifications.
