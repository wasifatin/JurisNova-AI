# Known Limitations & Engineering Transparency
## JurisNova AI — Honest Engineering Boundaries

---

## 1. Current Technical & Operational Limitations

1. **Scanned documents and indexing**
   English and Bengali OCR data are bundled. Image-only pages use local OCR. Scans can lose spaces or misread text and require manual review. Production uses a durable SQL queue with one worker. In development, deferred indexing runs in the API process unless EXTERNAL_INDEX_WORKER is enabled and the worker is started. See [Deployment](DEPLOYMENT.md).
2. **Local analysis and live inference**
   Local and demo modes use deterministic analysis with 384-dimensional vectors and report zero model tokens. Production requires credentials when a remote provider is selected. The health endpoint reports the configured mode. Check individual results for fallback after a provider failure.
3. **Static Policy Proof vs. Runtime Telemetry:**
   The compliance engine evaluates ingested policies and procedures. A policy stating an engineering control (e.g., MFA or WORM) is distinguished from operational indicators in text, but full runtime verification still requires live infrastructure log sampling (SIEM/CloudTrail connectors are planned post-competition).
4. **Cross-Jurisdiction Legal Conflicts & Unofficial Translations:**
   Where jurisdictions conflict (e.g., Bangladesh Bank 6-year log retention vs. GDPR Article 17 erasure), JurisNova flags the conflict and defers to qualified human legal counsel. All বাংলা translations of regulatory provisions are currently marked `is_official_translation=False` ("Unofficial translation; original English/statutory text remains authoritative").
5. **Synthetic Public-Sector Governance Dataset & Pre-Commercial Status:**
   The Dhaka City Services Authority Governance Twin uses synthetic demonstration data (`1,500` complaints, `20` projects, `15` procurements). All business pricing and market assumptions in [the business model](../../BUSINESS_MODEL.md) are planning assumptions, not realized customers or revenue.
6. **Non-Provision of Formal Legal Advice:**
   JurisNova AI provides evidence-first legal information and compliance decision support only. It never issues binding legal determinations, guilt verdicts, or autonomous compliance certifications.

7. **Language coverage**
   English and Bengali interface labels are available. Source documents, API responses, authored content and some dynamic messages retain their original language.
8. **Operational scope**
   The supplied deployment is single-host. High availability, horizontal scaling, restore testing, capacity validation and provider account configuration are separate deployment tasks.
