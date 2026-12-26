# REST API Reference Manual
## JurisNova AI — Governance, Risk & Compliance Platform

**Base URL:** `http://localhost:8000/api/v1` (or configured `NEXT_PUBLIC_API_URL`)  
**Interactive Swagger UI:** `http://localhost:8000/docs`  
**Authentication Header:** `Authorization: Bearer <JWT_ACCESS_TOKEN>`

---

## 1. Authentication & RBAC

### `POST /auth/login`
Authenticates user and returns JWT token with session details.
* **Request:**
```json
{
  "email": "compliance@jurisnova.ai",
  "password": "Compliance123!"
}
```
* **Response:** `200 OK`
```json
{
  "access_token": "eyJhbGciOi...",
  "token_type": "bearer",
  "user": {
    "id": "usr-compliance-off-01",
    "email": "compliance@jurisnova.ai",
    "full_name": "Sarah Jenkins, CAMS",
    "system_role": "Compliance Officer",
    "organization_id": "org-acme-fintech-01",
    "organization_name": "PrimeTrust Financial & Cloud Services"
  }
}
```

### `POST /auth/register`
Registers a new enterprise user and organizational workspace.
* **Request:**
```json
{
  "email": "officer@company.com",
  "password": "SecurePassword123!",
  "full_name": "Tariq Rahman",
  "organization_name": "PrimeTrust Global",
  "system_role": "Compliance Officer"
}
```

---

## 2. Executive Dashboard

### `GET /dashboard/stats`
Retrieves live aggregated metrics derived from persisted database records.
* **Response:** `200 OK`
```json
{
  "organization_name": "PrimeTrust Financial & Cloud Services",
  "jurisdiction": "Bangladesh & International",
  "overall_compliance_score": 78.5,
  "total_requirements": 6,
  "total_controls": 4,
  "controls_summary": {
    "compliant": 2,
    "partial": 1,
    "missing": 1
  },
  "open_compliance_findings": 2,
  "risks_summary": {
    "critical": 1,
    "high": 1,
    "moderate": 0,
    "low": 1
  },
  "remediation_summary": {
    "pending": 2,
    "completed": 0
  },
  "compliance_trends": [ ... ],
  "risk_distribution": [ ... ],
  "recent_agent_runs": [ ... ],
  "recent_audits": [ ... ],
  "upcoming_deadlines": [ ... ]
}
```

---

## 3. Document Intelligence & Ingestion

### `POST /documents/upload`
Accepts PDF, DOCX, TXT and Markdown. Set the multipart field defer_indexing=true to queue extraction and poll GET /documents/{id}. Only indexed records are searchable. Empty files end in FAILED or OCR_REQUIRED.
* **Request:** Multipart form data (`file`, `title`, `category`).
* **Response:** `200 OK` Document record with page and chunk counts.

New uploads record a SHA-256 fingerprint of the original bytes and check the file after writing it. The worker checks again before extraction. Existing documents without an upload fingerprint remain unverified.

### POST /documents/{id}/verify

Checks the stored file against its original fingerprint and records an audit event. The caller must belong to the document workspace. A pending indexing job returns 409. A completed check returns 200, including when the file has changed or cannot be read. Check the verified boolean, reason, verified_at, sha256_hash and recalculated_hash fields. A match only confirms byte equality with the upload. It cannot establish legal authenticity.

MCP document resources report the latest recorded result. New assessment citations retain a snapshot of the fingerprint and status at assessment time.

### `GET /documents`
Lists all document records for the authenticated organization.

### `GET /documents/{id}/chunks`
Lists all extracted semantic chunks with exact page numbers, section headers, and token counts.

### `DELETE /documents/{id}`
Deletes a document and cascades deletion across its chunks and versions.

---

## 4. Regulatory Knowledge Hub

### `GET /regulatory/sources`
Lists active regulatory sources (Bangladesh Bank ICT, GDPR, ISO 27001).

### `GET /regulatory/requirements?source_id={id}`
Lists mandatory obligations under a specific source.

### `POST /regulatory/requirements/search`
Performs vector semantic search over regulatory obligations.
* **Request:** `{"query": "audit log retention"}`

---

## 5. Compliance Gap Analyzer & Investigation

### `POST /compliance/investigate`
Requests with an unknown regulatory source return 404. Use the Accept header application/x-ndjson to receive stage events and a final result or error. The default JSON response waits for completion.
* **Request:**
```json
{
  "policy_scope": "Data Retention & Storage Policy",
  "regulatory_source_id": "reg-bb-ict-2023",
  "document_ids": []
}
```
* **Response:** Returns the newly persisted `ComplianceAssessment` with populated findings, verified citations, quantitative risk scores, remediation action proposals, and agent trace IDs.

### `GET /compliance/findings`
Lists compliance findings with optional filters (`status_filter`, `review_status`).

### `PATCH /compliance/findings/{id}/review`
The server records the current reviewer. Nonblank notes are required. Use override_status only with an Overridden decision.
* **Request:**
```json
{
  "human_review_status": "Approved",
  "human_review_notes": "Audited against production S3 Object Lock configuration.",
  "override_status": null
}
```

---

## 6. Risk Intelligence Center

### `GET /risks`
Lists operational risk records with Likelihood, Impact, Risk Score, and AI Rationale.

### `GET /risks/matrix`
Returns the 5x5 Likelihood x Impact distribution grid.

---

## 7. Remediation Action Management

### `GET /remediation/tasks`
Lists corrective action tasks with priority and SLA due dates.

### `POST /remediation/tasks/{id}/approve`
Human approval action transitioning task from `Proposed Action` to `Approved` or `Rejected`.

### `PATCH /remediation/tasks/{id}`
Updates task status and submits completion verification evidence.

---

## 8. Governance AI Assistant

### `POST /assistant/chat`
Answers compliance queries with grounded primary citations.
* **Request:** `{"query": "What is our mandatory transaction log retention timeline?"}`
* **Response:**
```json
{
  "query": "...",
  "evidence_found": true,
  "retrieved_evidence": "Retrieved from Enterprise_Data_Retention_Policy_v2.4.pdf (Page 4): ...",
  "interpretation": "Internal control CTL-DATA-01 mandates 7-year immutable retention...",
  "recommendations": "Maintain automated checksum validation...",
  "citations": [
    {
      "document_name": "Enterprise_Data_Retention_Policy_v2.4.pdf",
      "page_number": 4,
      "section": "Section 4.2",
      "confidence": 0.98
    }
  ],
  "uncertainty_level": "Low"
}
```

---

## 9. Audit Trails & Formal PDF Reports

### `GET /audits/logs`
Returns recorded activity for this organization.

### `GET /audits/export/pdf`
Provide assessment_id to export one assessment or omit it to export the latest. Missing assessments return 404. The response contains an assessment PDF (`Content-Type: application/pdf`).

---

## 10. AI Evaluation Suite

### `GET /evaluations/metrics`
Returns current benchmark metrics.

### `POST /evaluations/run-benchmark`
Executes live 40-scenario benchmark suite and returns freshly measured results.

## Presentation and review

- `GET /api/v1/dashboard/walkthrough` returns two read-only comparisons against the bundled training policy in demo mode. It is unavailable in production.
- `GET /api/v1/dashboard/stats` reports the configured analysis mode, review counts across the workspace and the latest assessment score. Open findings count pending reviews only.
- `GET /api/v1/compliance/findings` can return an evidence warning on a historical citation. Unsupported citations require fresh investigation before approval. Existing audit records are preserved.
