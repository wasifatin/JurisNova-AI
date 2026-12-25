import json
import time
from typing import Any, Dict, List, Optional
from mcp.server import MCPServer
from mcp.server.auth.settings import AuthSettings
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import AnyHttpUrl
from starlette.applications import Starlette

from app.core.config import settings
from app.core.database import SessionLocal
from app.mcp.auth import JurisNovaMCPTokenVerifier, resolve_caller_context
from app.mcp.security import (
    mcp_rate_limiter,
    record_mcp_audit,
    run_with_timeout,
    safe_error_payload,
    validate_int_range,
    validate_text_input,
)
from app.models.all_models import (
    Document,
    DocumentChunk,
    EvaluationRun,
    JurisdictionConflict,
    RegulatorySource,
    Requirement,
)
from app.services.legal_reasoning import LEGAL_INFORMATION_DISCLAIMER, LegalReasoningEngine
from app.services.rag_engine import RAGEngine


MCP_TOOL_CATALOG = [
    {"name": "search_legal_evidence", "category": "Legal Intelligence", "scope": "mcp:read"},
    {"name": "verify_legal_citation", "category": "Legal Intelligence", "scope": "mcp:read"},
    {"name": "get_regulatory_requirements", "category": "Legal Intelligence", "scope": "mcp:read"},
    {"name": "analyze_compliance_gap", "category": "Compliance Intelligence", "scope": "mcp:analyze"},
    {"name": "assess_legal_risk", "category": "Compliance Intelligence", "scope": "mcp:analyze"},
    {"name": "generate_remediation_plan", "category": "Compliance Intelligence", "scope": "mcp:analyze"},
    {"name": "verify_ai_finding", "category": "Compliance Intelligence", "scope": "mcp:read"},
    {"name": "run_evaluation_benchmark", "category": "Evaluation", "scope": "mcp:evaluate"},
    {"name": "get_evaluation_metrics", "category": "Evaluation", "scope": "mcp:read"},
]

MCP_RESOURCE_CATALOG = [
    {"uri": "jurisnova://regulations/catalog", "title": "Authorized Regulatory Catalog"},
    {"uri": "jurisnova://evidence/{document_id}", "title": "Organization Evidence Document Excerpts"},
    {"uri": "jurisnova://evaluations/latest", "title": "Latest Reproducible Evaluation Benchmark"},
    {"uri": "jurisnova://governance/methodology", "title": "JurisNova Justice & GRC Methodology"},
]

MCP_PROMPT_CATALOG = [
    "legal_research_workflow",
    "citation_verification_workflow",
    "compliance_investigation_workflow",
    "risk_assessment_workflow",
    "evidence_review_workflow",
]


def build_jurisnova_mcp_server(
    enable_http_auth: bool = True,
    allow_stdio_default: bool = False,
) -> MCPServer:
    """
    Constructs and configures the official JurisNova Justice Intelligence MCP Server
    using the official `mcp` Python SDK (`MCPServer`).
    """
    auth_settings = None
    token_verifier = None
    if enable_http_auth:
        auth_settings = AuthSettings(
            issuer_url=AnyHttpUrl("http://127.0.0.1:8000"),
            resource_server_url=AnyHttpUrl("http://127.0.0.1:8000/mcp"),
            required_scopes=["mcp:read"],
            validate_token_resource=False,
        )
        token_verifier = JurisNovaMCPTokenVerifier()

    mcp = MCPServer(
        name=settings.MCP_SERVER_NAME,
        version=settings.VERSION,
        instructions=(
            "JurisNova Justice Intelligence MCP Server provides evidence-first legal research, "
            "citation verification, compliance gap analysis, quantitative risk assessment, "
            "remediation planning, and evaluation benchmarks. Outputs are legal information and "
            "decision support only—never formal legal advice or binding determinations."
        ),
        auth=auth_settings,
        token_verifier=token_verifier,
    )

    def _guard(required_scope: str, op_type: str, target_name: str, summary: Dict[str, Any]):
        ctx = resolve_caller_context(
            required_scope=required_scope,
            allow_stdio_default=allow_stdio_default,
        )
        mcp_rate_limiter.check_and_consume(f"{ctx.organization_id}:{ctx.client_id}")
        return ctx

    # ------------------------------------------------------------------
    # LEGAL INTELLIGENCE TOOLS
    # ------------------------------------------------------------------

    @mcp.tool(
        name="search_legal_evidence",
        title="Search Legal & Regulatory Evidence",
        description=(
            "Search authorized legal, regulatory, and organization-scoped policy sources "
            "using hybrid semantic + BM25 retrieval with jurisdiction and source-type filters."
        ),
    )
    async def search_legal_evidence(
        query: str,
        jurisdiction: str = "All",
        source_type: str = "all",
        top_k: int = 5,
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            clean_query = validate_text_input(query, "query", max_len=2000)
            clean_jur = validate_text_input(jurisdiction, "jurisdiction", max_len=100, allow_empty=True) or "All"
            clean_src = validate_text_input(source_type, "source_type", max_len=50, allow_empty=True) or "all"
            if clean_src not in {"all", "internal_policy", "document", "regulation", "legislation", "regulatory"}:
                raise ValueError("source_type must be one of: all, internal_policy, regulation, legislation")
            k = validate_int_range(top_k, "top_k", 1, 20)

            ctx = _guard("mcp:read", "tool", "search_legal_evidence", {"query": clean_query[:80], "jurisdiction": clean_jur})

            async def _exec():
                db = SessionLocal()
                try:
                    results = RAGEngine.hybrid_search(
                        db=db,
                        query=clean_query,
                        org_id=ctx.organization_id,
                        jurisdiction=clean_jur,
                        source_type=clean_src,
                        top_k=k,
                        include_regulations=True,
                    )
                    formatted = [
                        {
                            "evidence_id": r["chunk_id"],
                            "source_identity": r["document_id"],
                            "document_title": r["document_name"],
                            "section_or_article": r["section_title"],
                            "page_number": r["page_number"],
                            "jurisdiction": r["jurisdiction"],
                            "source_authority_tier": r["source_authority_tier"],
                            "source_authority_label": r["source_authority_label"],
                            "effective_date": r.get("effective_date"),
                            "source_url": r.get("source_url"),
                            "retrieval_score": r["similarity_score"],
                            "confidence": r["confidence_tier"],
                            "verification_status": r["verification_status"],
                            "retrieved_evidence": r["content"],
                        }
                        for r in results
                    ]
                    return {
                        "query": clean_query,
                        "jurisdiction_filter": clean_jur,
                        "source_type_filter": clean_src,
                        "organization_id": ctx.organization_id,
                        "result_count": len(formatted),
                        "results": formatted,
                        "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
                    }
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "search_legal_evidence", "success",
                int((time.perf_counter() - started) * 1000),
                {"query": clean_query[:80], "count": out["result_count"]},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                ctx.transport if ctx else "streamable-http",
                "tool", "search_legal_evidence",
                "denied" if isinstance(exc, PermissionError) else "error",
                int((time.perf_counter() - started) * 1000),
                {"query": str(query)[:80]},
                str(err["message"]),
            )
            return err

    @mcp.tool(
        name="verify_legal_citation",
        title="Verify Legal Citation",
        description=(
            "Verify a claimed legal citation or excerpt against authorized regulatory provisions "
            "and organization-scoped evidence documents. Never invents citations."
        ),
    )
    async def verify_legal_citation(
        citation_text: str,
        req_code: str = "",
        document_id: str = "",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            clean_citation = validate_text_input(citation_text, "citation_text", max_len=3000, allow_empty=True)
            clean_req = validate_text_input(req_code, "req_code", max_len=80, allow_empty=True)
            clean_doc = validate_text_input(document_id, "document_id", max_len=80, allow_empty=True)
            if not clean_citation and not clean_req:
                return safe_error_payload(ValueError("Provide citation_text or req_code to verify."))

            ctx = _guard("mcp:read", "tool", "verify_legal_citation", {"req_code": clean_req})

            async def _exec():
                db = SessionLocal()
                try:
                    res = RAGEngine.verify_citation_against_corpus(
                        db=db,
                        org_id=ctx.organization_id,
                        citation_text=clean_citation,
                        document_id=clean_doc or None,
                        req_code=clean_req or None,
                    )
                    res["disclaimer"] = LEGAL_INFORMATION_DISCLAIMER
                    return res
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "verify_legal_citation", "success",
                int((time.perf_counter() - started) * 1000),
                {"req_code": clean_req, "exists": out.get("exists")},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "verify_legal_citation", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    @mcp.tool(
        name="get_regulatory_requirements",
        title="Get Regulatory Requirements",
        description="Retrieve applicable regulatory obligations filtered by jurisdiction, source code, or domain.",
    )
    async def get_regulatory_requirements(
        jurisdiction: str = "All",
        source_code: str = "",
        domain: str = "",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            clean_jur = validate_text_input(jurisdiction, "jurisdiction", max_len=100, allow_empty=True) or "All"
            clean_src = validate_text_input(source_code, "source_code", max_len=80, allow_empty=True)
            clean_dom = validate_text_input(domain, "domain", max_len=100, allow_empty=True)
            ctx = _guard("mcp:read", "tool", "get_regulatory_requirements", {"jurisdiction": clean_jur, "source_code": clean_src})

            async def _exec():
                db = SessionLocal()
                try:
                    q = db.query(Requirement).join(RegulatorySource, Requirement.source_id == RegulatorySource.id)
                    if clean_jur.lower() not in ("all", ""):
                        q = q.filter(
                            (RegulatorySource.jurisdiction.ilike(f"%{clean_jur}%"))
                            | (Requirement.jurisdiction.ilike(f"%{clean_jur}%"))
                        )
                    if clean_src:
                        q = q.filter(RegulatorySource.code.ilike(f"%{clean_src}%"))
                    if clean_dom:
                        q = q.filter(Requirement.domain.ilike(f"%{clean_dom}%"))

                    reqs = q.all()
                    conflicts = db.query(JurisdictionConflict).all()
                    applicable_conflicts = [
                        {
                            "conflict_code": c.conflict_code,
                            "title": c.title,
                            "jurisdictions": [c.jurisdiction_a, c.jurisdiction_b],
                            "requirements": [c.req_code_a, c.req_code_b],
                            "summary": c.conflict_summary,
                            "requires_human_counsel": c.requires_human_counsel,
                        }
                        for c in conflicts
                        if clean_jur.lower() in ("all", "")
                        or clean_jur.lower() in c.jurisdiction_a.lower()
                        or clean_jur.lower() in c.jurisdiction_b.lower()
                    ]
                    return {
                        "count": len(reqs),
                        "requirements": [
                            {
                                "id": r.id,
                                "req_code": r.req_code,
                                "title": r.title,
                                "title_bn": r.title_bn,
                                "is_official_translation": bool(r.is_official_translation),
                                "description": r.description,
                                "domain": r.domain,
                                "severity": r.severity,
                                "jurisdiction": r.jurisdiction or (r.source.jurisdiction if r.source else "Global"),
                                "source_title": r.source.title if r.source else None,
                                "source_code": r.source.code if r.source else None,
                                "source_authority_tier": r.source.source_authority_tier if r.source else "regulation",
                                "effective_date": r.effective_date or (r.source.effective_date if r.source else None),
                                "section_ref": r.section_ref,
                                "official_url": r.source.official_url if r.source else None,
                            }
                            for r in reqs
                        ],
                        "cross_jurisdiction_conflicts": applicable_conflicts,
                        "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
                    }
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "get_regulatory_requirements", "success",
                int((time.perf_counter() - started) * 1000),
                {"count": out["count"]},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "get_regulatory_requirements", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    # ------------------------------------------------------------------
    # COMPLIANCE INTELLIGENCE TOOLS
    # ------------------------------------------------------------------

    @mcp.tool(
        name="analyze_compliance_gap",
        title="Analyze Compliance Gap",
        description=(
            "Compare internal policy text (and/or organization corpus) against regulatory obligations "
            "using decomposed policy-vs-operational reasoning and uncertainty classification."
        ),
    )
    async def analyze_compliance_gap(
        policy_text: str,
        req_code: str = "",
        jurisdiction: str = "All",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            clean_policy = validate_text_input(policy_text, "policy_text", max_len=6000)
            clean_req = validate_text_input(req_code, "req_code", max_len=80, allow_empty=True)
            clean_jur = validate_text_input(jurisdiction, "jurisdiction", max_len=100, allow_empty=True) or "All"
            ctx = _guard("mcp:analyze", "tool", "analyze_compliance_gap", {"req_code": clean_req, "jurisdiction": clean_jur})

            async def _exec():
                db = SessionLocal()
                try:
                    q = db.query(Requirement).join(RegulatorySource, Requirement.source_id == RegulatorySource.id)
                    if clean_req:
                        q = q.filter(Requirement.req_code.ilike(f"%{clean_req}%"))
                    elif clean_jur.lower() not in ("all", ""):
                        q = q.filter(RegulatorySource.jurisdiction.ilike(f"%{clean_jur}%"))
                    reqs = q.limit(6).all()
                    if not reqs:
                        return {
                            "status": "no_matching_requirements",
                            "assessments": [],
                            "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
                        }

                    candidates = [
                        {
                            "chunk_id": "submitted-policy-excerpt",
                            "document_id": "submitted-policy",
                            "document_name": "Submitted Organizational Policy Text",
                            "page_number": 1,
                            "section_title": "Caller Provided Policy Excerpt",
                            "text_excerpt": clean_policy,
                            "source_authority_tier": "internal_policy",
                        }
                    ]
                    assessments = []
                    for r in reqs:
                        res = LegalReasoningEngine.evaluate_obligation_alignment(
                            {
                                "req_id": r.id,
                                "req_code": r.req_code,
                                "title": r.title,
                                "description": r.description,
                                "full_text": r.full_text,
                                "severity": r.severity,
                                "jurisdiction": r.jurisdiction or (r.source.jurisdiction if r.source else "Global"),
                                "operational_indicators": r.operational_indicators or [],
                            },
                            candidates,
                        )
                        assessments.append(res)

                    return {
                        "organization_id": ctx.organization_id,
                        "analyzed_count": len(assessments),
                        "human_review_required": True,
                        "assessments": assessments,
                        "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
                    }
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "analyze_compliance_gap", "success",
                int((time.perf_counter() - started) * 1000),
                {"analyzed_count": out.get("analyzed_count", 0)},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "analyze_compliance_gap", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    @mcp.tool(
        name="assess_legal_risk",
        title="Assess Legal & Compliance Risk",
        description="Calculate transparent Likelihood (1-5) x Impact (1-5) risk assessment with rationale.",
    )
    async def assess_legal_risk(
        finding_summary: str,
        compliance_status: str,
        regulatory_severity: str = "High",
        operational_exposure: str = "Standard",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            clean_summary = validate_text_input(finding_summary, "finding_summary", max_len=2000)
            clean_status = validate_text_input(compliance_status, "compliance_status", max_len=60)
            clean_sev = validate_text_input(regulatory_severity, "regulatory_severity", max_len=30)
            clean_exp = validate_text_input(operational_exposure, "operational_exposure", max_len=40, allow_empty=True) or "Standard"
            ctx = _guard("mcp:analyze", "tool", "assess_legal_risk", {"status": clean_status, "severity": clean_sev})

            status_norm = clean_status.lower()
            sev_norm = clean_sev.lower()
            if "implemented" == status_norm:
                likelihood = 1
                impact = 2 if sev_norm in ("low", "medium") else 3
            elif "partial" in status_norm:
                likelihood = 3 if clean_exp.lower() != "high" else 4
                impact = 4 if sev_norm in ("critical", "high") else 3
            else:  # Missing or Not Verifiable
                likelihood = 4 if sev_norm != "critical" else 5
                impact = 5 if sev_norm == "critical" else 4

            risk_score = likelihood * impact
            if risk_score <= 4:
                band = "Low"
            elif risk_score <= 9:
                band = "Moderate"
            elif risk_score <= 16:
                band = "High"
            else:
                band = "Critical"

            out = {
                "likelihood": likelihood,
                "impact": impact,
                "risk_score": risk_score,
                "max_score": 25,
                "severity_band": band,
                "formula": f"{likelihood} (Likelihood) x {impact} (Impact) = {risk_score}/25",
                "rationale": (
                    f"Compliance posture '{clean_status}' against '{clean_sev}' severity obligation "
                    f"under '{clean_exp}' exposure yields Likelihood={likelihood}/5 and Impact={impact}/5. "
                    f"Summary assessed: {clean_summary[:220]}"
                ),
                "human_review_required": True,
                "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
            }
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "assess_legal_risk", "success",
                int((time.perf_counter() - started) * 1000),
                {"risk_score": risk_score, "band": band},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "assess_legal_risk", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    @mcp.tool(
        name="generate_remediation_plan",
        title="Generate Remediation Plan",
        description="Generate structured remediation tasks requiring explicit human approval.",
    )
    async def generate_remediation_plan(
        affected_requirement: str,
        supporting_evidence: str,
        severity: str = "High",
        gap_summary: str = "",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            req_ref = validate_text_input(affected_requirement, "affected_requirement", max_len=500)
            supp_ev = validate_text_input(supporting_evidence, "supporting_evidence", max_len=2000)
            sev = validate_text_input(severity, "severity", max_len=30)
            gap = validate_text_input(gap_summary, "gap_summary", max_len=1500, allow_empty=True)
            ctx = _guard("mcp:analyze", "tool", "generate_remediation_plan", {"affected_requirement": req_ref})

            sev_norm = sev.lower()
            if sev_norm == "critical":
                timeframe = "14 Days"
                priority = "Critical"
            elif sev_norm == "high":
                timeframe = "30 Days"
                priority = "High"
            elif sev_norm in ("moderate", "medium"):
                timeframe = "60 Days"
                priority = "Medium"
            else:
                timeframe = "90 Days"
                priority = "Low"

            req_lower = req_ref.lower()
            if any(w in req_lower for w in ["gdpr", "privacy", "erasure", "data"]):
                owner = "Data Protection Officer & Privacy Engineering"
            elif any(w in req_lower for w in ["incident", "cirt", "breach"]):
                owner = "Security Operations Center (SOC) & CISO"
            else:
                owner = "IT Security & Compliance Operations"

            out = {
                "affected_requirement": req_ref,
                "supporting_evidence": supp_ev[:600],
                "severity": priority,
                "recommended_action": (
                    f"Close gap for {req_ref}: {gap or 'Update formal policy parameters and deploy verifiable technical controls.'} "
                    f"Attach operational log/configuration proof prior to sign-off."
                ),
                "ownership_suggestion": owner,
                "target_timeframe": timeframe,
                "human_approval_required": True,
                "approval_status": "Pending Human Authorization",
                "completion_evidence_criteria": f"Signed policy revision + runtime control verification log satisfying {req_ref}.",
                "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
            }
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "generate_remediation_plan", "success",
                int((time.perf_counter() - started) * 1000),
                {"priority": priority, "owner": owner},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "generate_remediation_plan", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    @mcp.tool(
        name="verify_ai_finding",
        title="Verify AI Finding Independently",
        description=(
            "Independently challenge an AI-generated finding against primary corpus evidence, "
            "jurisdiction alignment, source freshness, and hallucination checks."
        ),
    )
    async def verify_ai_finding(
        finding_claim: str,
        cited_excerpt: str,
        req_code: str = "",
        document_id: str = "",
        claimed_jurisdiction: str = "",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            claim = validate_text_input(finding_claim, "finding_claim", max_len=2500)
            excerpt = validate_text_input(cited_excerpt, "cited_excerpt", max_len=3000, allow_empty=True)
            req_c = validate_text_input(req_code, "req_code", max_len=80, allow_empty=True)
            doc_id = validate_text_input(document_id, "document_id", max_len=80, allow_empty=True)
            claimed_jur = validate_text_input(claimed_jurisdiction, "claimed_jurisdiction", max_len=100, allow_empty=True)
            ctx = _guard("mcp:read", "tool", "verify_ai_finding", {"req_code": req_c})

            async def _exec():
                db = SessionLocal()
                try:
                    verification = RAGEngine.verify_citation_against_corpus(
                        db=db,
                        org_id=ctx.organization_id,
                        citation_text=excerpt or claim,
                        document_id=doc_id or None,
                        req_code=req_c or None,
                    )
                    issues: List[str] = list(verification.get("uncertainty_warnings", []))
                    ref = verification.get("exact_reference") or {}
                    if claimed_jur and ref.get("jurisdiction"):
                        if claimed_jur.lower() not in ref["jurisdiction"].lower() and "global" not in ref["jurisdiction"].lower():
                            issues.append(
                                f"Jurisdiction mismatch: finding claims '{claimed_jur}' but primary source is '{ref['jurisdiction']}'."
                            )
                    if not verification.get("exists"):
                        issues.append("Unsupported claim or potential fabricated citation: excerpt does not match authorized corpus.")

                    passed = bool(verification.get("exists") and verification.get("confidence", 0.0) >= 0.70 and len(issues) == 0)
                    status = "Verified" if passed else ("Needs Human Review" if verification.get("exists") else "Unverified / Rejected")
                    return {
                        "verification_passed": passed,
                        "verification_status": status,
                        "citation_confidence": verification.get("confidence", 0.0),
                        "exact_reference": verification.get("exact_reference"),
                        "issues_identified": issues,
                        "human_review_required": True,
                        "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
                    }
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "verify_ai_finding", "success",
                int((time.perf_counter() - started) * 1000),
                {"status": out["verification_status"]},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "verify_ai_finding", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    # ------------------------------------------------------------------
    # EVALUATION TOOLS
    # ------------------------------------------------------------------

    @mcp.tool(
        name="run_evaluation_benchmark",
        title="Run Evaluation Benchmark",
        description="Execute reproducible JurisNova evaluation scenarios and return actual measured metrics.",
    )
    async def run_evaluation_benchmark() -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            ctx = _guard("mcp:evaluate", "tool", "run_evaluation_benchmark", {})
            from app.evaluation.benchmark import EvaluationBenchmark

            async def _exec():
                return EvaluationBenchmark.run_benchmark(persist=True)

            out = await run_with_timeout(_exec(), timeout_seconds=30.0)
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "run_evaluation_benchmark", "success",
                int((time.perf_counter() - started) * 1000),
                {"pass_rate": out.get("pass_rate")},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "run_evaluation_benchmark", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    @mcp.tool(
        name="get_evaluation_metrics",
        title="Get Evaluation Metrics",
        description="Return latest evaluation benchmark metrics, sample sizes, and methodology without exposing tenant data.",
    )
    async def get_evaluation_metrics() -> Dict[str, Any]:
        started = time.perf_counter()
        ctx = None
        try:
            ctx = _guard("mcp:read", "tool", "get_evaluation_metrics", {})

            async def _exec():
                db = SessionLocal()
                try:
                    run = db.query(EvaluationRun).order_by(EvaluationRun.created_at.desc()).first()
                    if not run:
                        from app.evaluation.benchmark import EvaluationBenchmark
                        return EvaluationBenchmark.run_benchmark(persist=True)
                    return {
                        "id": run.id,
                        "total_scenarios": run.total_scenarios,
                        "precision_at_k": run.precision_at_k,
                        "citation_accuracy": run.citation_accuracy,
                        "faithfulness_score": run.faithfulness_score,
                        "gap_detection_f1": run.gap_detection_f1,
                        "risk_consistency": run.risk_consistency,
                        "avg_latency_ms": run.avg_latency_ms,
                        "token_usage_avg": run.token_usage_avg,
                        "pass_rate": run.pass_rate,
                        "results_json": run.results_json,
                        "methodology": run.methodology,
                        "created_at": run.created_at.isoformat() if run.created_at else None,
                    }
                finally:
                    db.close()

            out = await run_with_timeout(_exec())
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "tool", "get_evaluation_metrics", "success",
                int((time.perf_counter() - started) * 1000), {},
            )
            return out
        except Exception as exc:
            err = safe_error_payload(exc)
            record_mcp_audit(
                ctx.organization_id if ctx else None,
                ctx.client_id if ctx else "unauthenticated",
                ctx.subject if ctx else None,
                "streamable-http", "tool", "get_evaluation_metrics", "error",
                int((time.perf_counter() - started) * 1000), {}, err["message"],
            )
            return err

    # ------------------------------------------------------------------
    # MCP RESOURCES
    # ------------------------------------------------------------------

    @mcp.resource(
        "jurisnova://regulations/catalog",
        name="regulations_catalog",
        title="Authorized Regulatory Catalog",
        description="Catalog of active regulatory frameworks, jurisdictions, authority tiers, and effective dates.",
        mime_type="application/json",
    )
    def resource_regulations_catalog() -> str:
        started = time.perf_counter()
        ctx = _guard("mcp:read", "resource", "jurisnova://regulations/catalog", {})
        db = SessionLocal()
        try:
            sources = db.query(RegulatorySource).all()
            payload = {
                "catalog_count": len(sources),
                "sources": [
                    {
                        "id": s.id,
                        "code": s.code,
                        "title": s.title,
                        "jurisdiction": s.jurisdiction,
                        "issuing_authority": s.issuing_authority,
                        "source_authority_tier": s.source_authority_tier,
                        "effective_date": s.effective_date,
                        "freshness_status": s.freshness_status,
                        "official_url": s.official_url,
                        "requirement_count": len(s.requirements),
                    }
                    for s in sources
                ],
                "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
            }
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "resource", "jurisnova://regulations/catalog", "success",
                int((time.perf_counter() - started) * 1000), {},
            )
            return json.dumps(payload, indent=2)
        finally:
            db.close()

    @mcp.resource(
        "jurisnova://evidence/{document_id}",
        name="evidence_document",
        title="Organization Evidence Document",
        description="Authorized sanitized chunks for a document belonging to the authenticated organization.",
        mime_type="application/json",
    )
    def resource_evidence_document(document_id: str) -> str:
        started = time.perf_counter()
        ctx = _guard("mcp:read", "resource", f"jurisnova://evidence/{document_id}", {"document_id": document_id})
        db = SessionLocal()
        try:
            doc = (
                db.query(Document)
                .filter(Document.id == document_id, Document.organization_id == ctx.organization_id)
                .first()
            )
            if not doc:
                record_mcp_audit(
                    ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                    "resource", f"jurisnova://evidence/{document_id}", "denied",
                    int((time.perf_counter() - started) * 1000),
                    {}, "Document not found in caller organization scope",
                )
                return json.dumps({"error": True, "message": "Document not found or unauthorized for organization."})

            chunks = (
                db.query(DocumentChunk)
                .filter(DocumentChunk.document_id == doc.id)
                .order_by(DocumentChunk.chunk_index.asc())
                .all()
            )
            payload = {
                "document_id": doc.id,
                "sha256_hash": doc.sha256_hash,
                "hash_algorithm": doc.hash_algorithm,
                "integrity_status": doc.integrity_status,
                "last_verified_at": doc.last_verified_at.isoformat() if doc.last_verified_at else None,
                "title": doc.title,
                "category": doc.category,
                "jurisdiction": doc.jurisdiction,
                "source_authority_tier": doc.source_authority_tier,
                "page_count": doc.page_count,
                "chunks": [
                    {
                        "chunk_id": c.id,
                        "chunk_index": c.chunk_index,
                        "page_number": c.page_number,
                        "section_title": c.section_title,
                        "content": RAGEngine.sanitize_untrusted_text(c.content),
                    }
                    for c in chunks
                ],
            }
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "resource", f"jurisnova://evidence/{document_id}", "success",
                int((time.perf_counter() - started) * 1000), {},
            )
            return json.dumps(payload, indent=2)
        finally:
            db.close()

    @mcp.resource(
        "jurisnova://evaluations/latest",
        name="evaluations_latest",
        title="Latest Evaluation Metrics",
        description="Latest reproducible benchmark evaluation summary.",
        mime_type="application/json",
    )
    def resource_latest_evaluation() -> str:
        ctx = _guard("mcp:read", "resource", "jurisnova://evaluations/latest", {})
        db = SessionLocal()
        try:
            run = db.query(EvaluationRun).order_by(EvaluationRun.created_at.desc()).first()
            if not run:
                return json.dumps({"status": "no_runs_recorded"})
            data = {
                "id": run.id,
                "total_scenarios": run.total_scenarios,
                "precision_at_k": run.precision_at_k,
                "citation_accuracy": run.citation_accuracy,
                "faithfulness_score": run.faithfulness_score,
                "gap_detection_f1": run.gap_detection_f1,
                "risk_consistency": run.risk_consistency,
                "avg_latency_ms": run.avg_latency_ms,
                "token_usage_avg": run.token_usage_avg,
                "pass_rate": run.pass_rate,
                "results_json": run.results_json,
                "methodology": run.methodology,
            }
            record_mcp_audit(
                ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
                "resource", "jurisnova://evaluations/latest", "success", 1, {},
            )
            return json.dumps(data, indent=2)
        finally:
            db.close()

    @mcp.resource(
        "jurisnova://governance/methodology",
        name="governance_methodology",
        title="Justice & Governance Methodology",
        description="JurisNova evidence-first methodology, authority hierarchy, risk scoring, and human oversight policy.",
        mime_type="application/json",
    )
    def resource_governance_methodology() -> str:
        ctx = _guard("mcp:read", "resource", "jurisnova://governance/methodology", {})
        record_mcp_audit(
            ctx.organization_id, ctx.client_id, ctx.subject, ctx.transport,
            "resource", "jurisnova://governance/methodology", "success", 1, {},
        )
        return json.dumps(
            {
                "platform": "JurisNova AI — Justice Intelligence Platform",
                "authority_hierarchy": [
                    "binding_legislation",
                    "regulation",
                    "government_circular",
                    "official_guidance",
                    "internal_policy",
                    "secondary_commentary",
                ],
                "risk_matrix": "Likelihood (1-5) x Impact (1-5): 1-4 Low, 5-9 Moderate, 10-16 High, 17-25 Critical",
                "governance_health_weights": {
                    "service_delivery": 0.45,
                    "procurement_performance": 0.25,
                    "citizen_satisfaction": 0.15,
                    "project_progress": 0.10,
                    "complaint_resolution": 0.05,
                },
                "human_oversight_policy": "AI never issues binding legal rulings, guilt determinations, or autonomous compliance certification.",
                "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
            },
            indent=2,
        )

    # ------------------------------------------------------------------
    # MCP PROMPTS
    # ------------------------------------------------------------------

    @mcp.prompt(
        name="legal_research_workflow",
        title="Legal Research Workflow",
        description="Evidence-first legal research prompt requiring jurisdiction anchoring and uncertainty disclosure.",
    )
    def legal_research_workflow(question: str, jurisdiction: str = "Bangladesh") -> str:
        return (
            f"Conduct evidence-first legal information research for question: '{question}' "
            f"(Jurisdiction scope: {jurisdiction}).\n"
            "1. Invoke `get_regulatory_requirements` and `search_legal_evidence`.\n"
            "2. Distinguish binding legislation, regulatory directives, official guidance, and internal policies.\n"
            "3. Quote exact source excerpts and verify every citation via `verify_legal_citation`.\n"
            "4. Explicitly state uncertainty, missing sources, and cross-jurisdiction conflicts.\n"
            "5. Include the non-legal-advice disclaimer and require human legal review."
        )

    @mcp.prompt(
        name="citation_verification_workflow",
        title="Citation Verification Workflow",
        description="Adversarial citation audit workflow preventing fabricated statutes or misquoted clauses.",
    )
    def citation_verification_workflow(citation_text: str, req_code: str = "") -> str:
        return (
            f"Audit the claimed legal citation: '{citation_text}' (Requirement ref: '{req_code}').\n"
            "1. Call `verify_legal_citation` against the authorized corpus.\n"
            "2. Reject or flag any citation whose lexical/semantic overlap is insufficient.\n"
            "3. Never fabricate missing statutory numbers or URLs."
        )

    @mcp.prompt(
        name="compliance_investigation_workflow",
        title="Compliance Investigation Workflow",
        description="End-to-end compliance gap, risk, remediation, and verification workflow.",
    )
    def compliance_investigation_workflow(policy_scope: str, jurisdiction: str = "Bangladesh") -> str:
        return (
            f"Investigate compliance posture for '{policy_scope}' in jurisdiction '{jurisdiction}'.\n"
            "1. Call `search_legal_evidence` to retrieve primary policy and regulatory evidence.\n"
            "2. Call `analyze_compliance_gap` and distinguish policy statements from operational proof.\n"
            "3. Call `assess_legal_risk` and `generate_remediation_plan`.\n"
            "4. Independently challenge findings with `verify_ai_finding`.\n"
            "5. Present results for human review sign-off."
        )

    @mcp.prompt(
        name="risk_assessment_workflow",
        title="Risk Assessment Workflow",
        description="Transparent Likelihood x Impact 1-5 risk scoring workflow.",
    )
    def risk_assessment_workflow(finding_summary: str, severity: str = "High") -> str:
        return (
            f"Evaluate risk for finding '{finding_summary}' (Regulatory severity: {severity}).\n"
            "Invoke `assess_legal_risk`, report the exact L x I score and severity band, "
            "and surface any evidence uncertainty."
        )

    @mcp.prompt(
        name="evidence_review_workflow",
        title="Evidence Review Workflow",
        description="Human-in-the-loop evidence inspection and verification workflow.",
    )
    def evidence_review_workflow(document_id: str) -> str:
        return (
            f"Inspect primary source chunks for document '{document_id}' using resource "
            f"`jurisnova://evidence/{document_id}` and verify claims via `verify_ai_finding`. "
            "Highlight unverified claims and require officer sign-off before closure."
        )

    return mcp


def create_mcp_http_app(
    enable_http_auth: bool = True,
    stateless_http: bool = False,
) -> tuple[MCPServer, Starlette]:
    mcp_server = build_jurisnova_mcp_server(
        enable_http_auth=enable_http_auth,
        allow_stdio_default=False,
    )
    transport_security = TransportSecuritySettings(
        enable_dns_rebinding_protection=True,
        allowed_hosts=list(settings.MCP_ALLOWED_HOSTS),
        allowed_origins=["*"],
    )
    starlette_app = mcp_server.streamable_http_app(
        streamable_http_path=settings.MCP_MOUNT_PATH,
        json_response=True,
        stateless_http=stateless_http,
        max_request_body_size=settings.MCP_MAX_REQUEST_BYTES,
        transport_security=transport_security,
    )
    return mcp_server, starlette_app
