<div align="center">

<img src="frontend/public/jurisnova.png" alt="JurisNova AI" width="96">

# JurisNova AI

**From a compliance finding to the evidence behind it**

GovernanceIQ · AI Builders World Congress 2026 · English and বাংলা

[Try the guided review](https://jurisnovaai.vercel.app/walkthrough) · [Open the dashboard](https://jurisnovaai.vercel.app/dashboard) · [Verify a document](https://jurisnovaai.vercel.app/documents) · [Explore the architecture](ARCHITECTURE.md)

[![Regression checks](https://github.com/wasifatin/JurisNova-AI/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/wasifatin/JurisNova-AI/actions/workflows/test.yml)

</div>

A compliance officer needs to know which policy supports a finding, whether the evidence has changed and who should act next. JurisNova AI brings those questions into one bilingual workspace. Reviewers can inspect the source passage, challenge a conclusion and track corrective work.

![Executive dashboard showing the fictional demo workspace](docs/images/dashboard.png)

## Try the demo in three minutes

[Download the silent walkthrough](docs/images/review-demo.webm) · Recorded with fictional documents in an isolated demo.

Start in the [read-only exercise](https://jurisnovaai.vercel.app/walkthrough). The demo uses local retrieval and rules. No live generative model is active. Inspect the storage clause, then ask the breach notification question. The second question has no supporting passage. Practice decisions disappear when you leave.

Use the **Compliance Officer** demo profile if prompted. The shared workspace contains fictional data. Please use the bundled examples and keep confidential files out of the public demo.

| Step | What to try | What to look for |
| --- | --- | --- |
| 1 | Open the [Document Library](https://jurisnovaai.vercel.app/documents) and click **Verify Integrity** on the **Removal Record** DOCX. | The stored and recalculated SHA-256 fingerprints match. |
| 2 | Repeat the check on **Access Log (edited copy)**. | The two values differ. The stored copy was deliberately changed after indexing. |
| 3 | Open [Compliance Findings](https://jurisnovaai.vercel.app/compliance/findings) and inspect the evidence for a finding. | Compare the cited passage with the conclusion before deciding whether to accept it. |
| 4 | Visit the [Justice Knowledge Graph](https://jurisnovaai.vercel.app/knowledge-graph) and switch between English and বাংলা. | Follow relationships between obligations, evidence and findings. Check which links are inferred. |

<details>
<summary>Expected results for all seven sample documents</summary>

| Sample | Format | Expected result |
| --- | --- | --- |
| Cybersecurity Incident Escalation Framework | PDF | Verified |
| Identity & Privileged Access Control Specification | DOCX | Verified |
| Enterprise Data Retention & Storage Policy | PDF | Verified |
| Access Review | PDF | Verified |
| Removal Record | DOCX | Verified |
| Closure Checklist | Markdown | Verified |
| Access Log (edited copy) | TXT | Check failed |

The [downloadable samples](Integrity-Samples/) are clean originals. The demo edits only its stored TXT copy. Uploading the original separately should pass. Older copies without upload fingerprints may use a labeled demo reference. A match establishes byte equality with the reference. It cannot prove authorship or legal authenticity.

</details>

## How an investigation works

```mermaid
flowchart LR
  A[Reviewer] --> B[Next.js]
  B --> C[FastAPI]
  X[External client] --> M[MCP tools]
  M --> C
  C --> D[LangGraph investigation]
  D --> E[Passages and requirements]
  E --> F[Risk and remediation]
  F --> G[Citation checks]
  G --> H[Human review]
  H --> I[Audit trail]
```


1. **Collect evidence.** FastAPI accepts PDF, DOCX, TXT and Markdown files. The indexer extracts passages and keeps their document references. Local OCR supports English and Bengali scans.
2. **Compare requirements.** A LangGraph workflow combines keyword and vector retrieval to find relevant policy language and compare it with regulatory requirements.
3. **Review the reasoning.** Reviewers can inspect citations, follow agent traces and distinguish AI-inferred relationships from verified ones. Legal interpretation and approval remain human decisions.
4. **Track follow-up.** Teams can connect findings to risks, assign remediation and export audit records. The public services workspace also covers citizen reports, procurement and project delivery.

The Next.js and TypeScript interface uses a Python API backed by SQLAlchemy. The [Model Context Protocol server](docs/mcp/MCP_ARCHITECTURE.md) gives external clients access to tools and resources through authenticated requests. The demo supports deterministic local analysis without a paid model key.

## Run locally

The regression workflow uses Python 3.14 and Node.js 22. Clone the repository and open two terminals at its root. These commands use a separate demo database. For PowerShell instructions and production settings, see [Setup and deployment](docs/development/DEPLOYMENT.md).

**Terminal 1 · API on macOS or Linux**

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -c constraints.txt -r requirements.txt
export DEMO_MODE=true ALLOW_DEMO_AUTH_FALLBACK=true ENVIRONMENT=development
export DATABASE_URL=sqlite:///./jurisnova-demo.db UPLOAD_DIR=./uploads/demo LLM_PROVIDER=local
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 · Web application**

```sh
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000` in your browser. The interactive API reference is at `http://127.0.0.1:8000/docs`. Keep demo authentication disabled in production.

## Testing and evaluation

[GitHub Actions](https://github.com/wasifatin/JurisNova-AI/actions/workflows/test.yml) runs API tests, browser workflows, release checks and a Docker Compose smoke test. The [50-scenario benchmark](docs/development/EVALUATION.md) evaluates deterministic retrieval, citation checks and scoring. Live model accuracy requires separate evaluation.

The synthetic benchmark reports **46/50** for document coverage and **43/50** when comparing the stricter review decisions directly with the original labels. Read the [case breakdown](docs/development/EVALUATION.md) before interpreting either number. No customer accuracy or time saving is implied.

See [test instructions](docs/development/TESTING_AND_QA.md), [known limitations](docs/development/KNOWN_LIMITATIONS.md) and [security controls](SECURITY.md) before assessing deployment readiness.

## Documentation

| Topic | Guides |
| --- | --- |
| Product and adoption | [Business model and pricing assumptions](BUSINESS_MODEL.md) · [Product requirements](docs/product/PRD.md) · [Design system](docs/product/DESIGN_SYSTEM.md) |
| Architecture | [System overview](ARCHITECTURE.md) · [Agent workflow](docs/technical/AI_AGENTS.md) · [Retrieval and citations](docs/technical/RAG_ARCHITECTURE.md) |
| Evidence and APIs | [Data lifecycle](docs/technical/DATA_LIFECYCLE.md) · [REST API](docs/technical/API.md) · [Integration plans](docs/technical/INTEGRATION.md) |
| MCP | [Architecture](docs/mcp/MCP_ARCHITECTURE.md) · [Setup](docs/mcp/MCP_SETUP.md) · [Demo](docs/mcp/MCP_DEMO.md) · [Security](docs/mcp/MCP_SECURITY.md) |

## Pilot proposal

Our proposed first customer is a Bangladesh fintech compliance team preparing an access review. The [pilot protocol](docs/product/PILOT.md) compares manual and assisted reviews on the same evidence and describes how a diaspora reviewer could validate cross-border sources. No paid deployments or measured customer savings are claimed.

## Team

**Md. Tanvir Hossain** (team lead) · Fatin Sharhad · Tahmid Islam · Muskan Meheg Oyishi

Released under the [MIT License](LICENSE). OCR model sources and checksums are documented in the [Tesseract attribution](backend/tessdata/README.md).
