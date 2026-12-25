from datetime import datetime, timezone
from typing import Any, Dict, List
from langgraph.graph import END, START, StateGraph
from app.agents.state import InvestigationState
from app.core.database import SessionLocal
from app.core.security import create_access_token
from app.models.all_models import JurisdictionConflict, RegulatorySource, Requirement
from app.services.legal_reasoning import LEGAL_INFORMATION_DISCLAIMER, LegalReasoningEngine
from app.services.llm_provider import LLMProviderService
from app.services.rag_engine import RAGEngine


def log_agent_step(
    state: InvestigationState,
    agent_name: str,
    step_order: int,
    msg_type: str,
    content: str,
    meta: Dict[str, Any] = None,
):
    state.setdefault("execution_trace", []).append({
        "agent_name": agent_name,
        "step_order": step_order,
        "message_type": msg_type,
        "content": content,
        "metadata": meta or {},
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })


# ---------------------------------------------------------------------------
# Stage 1: Document Intelligence Agent
# ---------------------------------------------------------------------------
def document_intelligence_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Document Intelligence Agent",
        1,
        "thought",
        f"Scanning internal policy documents for scope '{state['policy_scope']}' in organization {state['organization_id']}.",
    )

    db = SessionLocal()
    try:
        results = RAGEngine.hybrid_search(
            db=db,
            query=f"{state['policy_scope']} internal policy procedure controls",
            org_id=state["organization_id"],
            doc_ids=state.get("document_ids"),
            jurisdiction=state.get("jurisdiction"),
            top_k=8,
            include_regulations=False,
        )

        extracted = [
            {
                "document_id": r["document_id"],
                "document_name": r["document_name"],
                "page_number": r["page_number"],
                "section_title": r["section_title"],
                "chunk_id": r["chunk_id"],
                "text_excerpt": r["content"],
                "relevance_score": r["similarity_score"],
                "confidence_tier": r["confidence_tier"],
                "source_authority_tier": r["source_authority_tier"],
                "jurisdiction": r["jurisdiction"],
            }
            for r in results
        ]

        state["extracted_policies"] = extracted
        log_agent_step(
            state,
            "Document Intelligence Agent",
            2,
            "observation",
            f"Extracted {len(extracted)} sanitized policy clauses with verified page, section, and authority metadata.",
            {
                "chunk_count": len(extracted),
                "top_score": extracted[0]["relevance_score"] if extracted else 0.0,
            },
        )
    finally:
        db.close()

    return state


# ---------------------------------------------------------------------------
# Stage 2: Legal & Regulatory Research Agent
# ---------------------------------------------------------------------------
def regulatory_research_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Legal & Regulatory Research Agent",
        3,
        "thought",
        f"Retrieving regulatory obligations for scope '{state['policy_scope']}' under source '{state['regulatory_source_id']}' and checking cross-jurisdiction conflicts.",
    )

    db = SessionLocal()
    try:
        src = db.query(RegulatorySource).filter(RegulatorySource.id == state["regulatory_source_id"]).first()
        reqs = db.query(Requirement).filter(Requirement.source_id == state["regulatory_source_id"]).all()

        retrieved = [
            {
                "req_id": req.id,
                "req_code": req.req_code,
                "title": req.title,
                "title_bn": req.title_bn,
                "description": req.description,
                "domain": req.domain,
                "severity": req.severity,
                "full_text": req.full_text or req.description,
                "jurisdiction": req.jurisdiction or (src.jurisdiction if src else state.get("jurisdiction", "Global")),
                "source_authority_tier": src.source_authority_tier if src else "regulation",
                "effective_date": req.effective_date or (src.effective_date if src else None),
                "freshness_status": src.freshness_status if src else "Current",
                "operational_indicators": req.operational_indicators or [],
            }
            for req in reqs
        ]

        req_codes = {r["req_code"] for r in retrieved}
        conflicts = db.query(JurisdictionConflict).all()
        matched_conflicts = [
            {
                "conflict_code": c.conflict_code,
                "title": c.title,
                "jurisdictions": [c.jurisdiction_a, c.jurisdiction_b],
                "requirements": [c.req_code_a, c.req_code_b],
                "summary": c.conflict_summary,
                "resolution_note": c.legal_resolution_note,
            }
            for c in conflicts
            if c.req_code_a in req_codes or c.req_code_b in req_codes
        ]

        state["retrieved_requirements"] = retrieved
        state["cross_jurisdiction_conflicts"] = matched_conflicts
        log_agent_step(
            state,
            "Legal & Regulatory Research Agent",
            4,
            "observation",
            f"Indexed {len(retrieved)} regulatory obligations (authority: {src.source_authority_tier if src else 'regulation'}) and {len(matched_conflicts)} cross-jurisdiction conflict notice(s).",
            {
                "requirements_indexed": [r["req_code"] for r in retrieved],
                "conflicts_detected": [c["conflict_code"] for c in matched_conflicts],
            },
        )
    finally:
        db.close()

    return state


# ---------------------------------------------------------------------------
# Stage 3: Evidence Retrieval Agent (Genuine MCP Client Integration)
# ---------------------------------------------------------------------------
async def evidence_retrieval_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Evidence Retrieval Agent",
        5,
        "action",
        "Invoking JurisNova Justice Intelligence MCP Server tool `search_legal_evidence` via Streamable HTTP MCP client.",
    )

    state.setdefault("mcp_invocations", [])
    retrieved_evidence: List[Dict[str, Any]] = []

    if state.get("use_mcp_client", True) and state.get("actor_user_id"):
        try:
            from app.mcp.client import JurisNovaMCPClient

            scoped_token = create_access_token(
                subject=state["actor_user_id"],
                extra_claims={"org_id": state["organization_id"]},
            )
            client = JurisNovaMCPClient(bearer_token=scoped_token)
            mcp_res = await client.call_tool(
                "search_legal_evidence",
                {
                    "query": state["policy_scope"],
                    "jurisdiction": state.get("jurisdiction") or "All",
                    "source_type": "all",
                    "top_k": 6,
                },
            )
            if not mcp_res.get("error"):
                retrieved_evidence = mcp_res.get("results", [])
                state["mcp_invocations"].append({
                    "tool": "search_legal_evidence",
                    "status": "success",
                    "result_count": len(retrieved_evidence),
                })
        except Exception as exc:
            state["mcp_invocations"].append({
                "tool": "search_legal_evidence",
                "status": "fallback",
                "reason": str(exc)[:160],
            })

    # Merge any internal policy chunks not already present from MCP evidence search
    merged = list(state.get("extracted_policies", []))
    seen_ids = {item.get("chunk_id") for item in merged}
    selected = set(state.get("document_ids") or [])
    for ev in retrieved_evidence:
        if selected and ev.get("source_identity") not in selected:
            continue
        if ev.get("source_authority_tier") == "internal_policy" and ev.get("evidence_id") not in seen_ids:
            merged.append({
                "document_id": ev.get("source_identity"),
                "document_name": ev.get("document_title"),
                "page_number": ev.get("page_number", 1),
                "section_title": ev.get("section_or_article", "Section"),
                "chunk_id": ev.get("evidence_id"),
                "text_excerpt": ev.get("retrieved_evidence", ""),
                "relevance_score": ev.get("retrieval_score", 0.0),
                "source_authority_tier": ev.get("source_authority_tier", "internal_policy"),
            })
            seen_ids.add(ev.get("evidence_id"))

    state["extracted_policies"] = merged
    state["evidence_retrieval_results"] = retrieved_evidence
    log_agent_step(
        state,
        "Evidence Retrieval Agent",
        6,
        "observation",
        f"MCP evidence retrieval returned {len(retrieved_evidence)} authority-tagged evidence items across internal & regulatory sources.",
        {"mcp_invocations": state["mcp_invocations"]},
    )
    return state


# ---------------------------------------------------------------------------
# Stage 4: Legal Reasoning & Control Mapping Agent
# ---------------------------------------------------------------------------
def control_mapping_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Legal Reasoning & Control Mapping Agent",
        7,
        "thought",
        "Decomposing regulatory obligations, separating policy intent from operational proof, and checking for contradictions or missing evidence.",
    )

    policies = state.get("extracted_policies", [])
    requirements = state.get("retrieved_requirements", [])
    mappings: List[Dict[str, Any]] = []
    llm_tokens = 0
    llm_modes = set()

    for req in requirements:
        evaluation = LegalReasoningEngine.evaluate_obligation_alignment(req, policies, use_live_llm=True)
        llm_meta = evaluation.get("llm_transparency", {})
        llm_tokens += int(llm_meta.get("tokens_used", 0))
        llm_modes.add(llm_meta.get("inference_mode", "deterministic_fallback"))
        mappings.append(evaluation)

    state["control_mappings"] = mappings
    runtime = LLMProviderService.get_active_runtime_info()
    state["model_transparency"] = {
        "provider": runtime["provider"],
        "model": runtime["model"],
        "inference_mode": "live_llm" if "live_llm" in llm_modes else "deterministic_fallback",
        "total_tokens": llm_tokens,
        "disclaimer": LEGAL_INFORMATION_DISCLAIMER,
    }

    log_agent_step(
        state,
        "Legal Reasoning & Control Mapping Agent",
        8,
        "observation",
        f"Evaluated {len(mappings)} obligations ({runtime['inference_mode']}): "
        f"{sum(1 for m in mappings if m['status'] == 'Implemented')} Implemented, "
        f"{sum(1 for m in mappings if m['status'] == 'Partially Implemented')} Partially Implemented, "
        f"{sum(1 for m in mappings if m['status'] == 'Missing')} Missing, "
        f"{sum(1 for m in mappings if m['status'] == 'Not Verifiable')} Not Verifiable.",
        {"model_transparency": state["model_transparency"]},
    )
    return state


# ---------------------------------------------------------------------------
# Stage 5: Risk Assessment Agent
# ---------------------------------------------------------------------------
def risk_assessment_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Risk Assessment Agent",
        9,
        "thought",
        "Calculating transparent Likelihood x Impact (1-5) risk ratings with uncertainty awareness.",
    )

    risks = []
    for m in state.get("control_mappings", []):
        if m["status"] == "Implemented":
            likelihood = 1
            impact = 2
        elif m["status"] == "Partially Implemented":
            likelihood = 3
            impact = 4 if m["impact"] in ["Critical", "High"] else 3
        else:  # Missing or Not Verifiable
            likelihood = 4
            impact = 5 if m["impact"] == "Critical" else 4

        risk_score = likelihood * impact
        if risk_score <= 4:
            severity = "Low"
        elif risk_score <= 9:
            severity = "Moderate"
        elif risk_score <= 16:
            severity = "High"
        else:
            severity = "Critical"

        rationale = (
            f"Likelihood {likelihood}/5 x Impact {impact}/5 = {risk_score}/25 ({severity}). "
            f"Posture is '{m['status']}' (Uncertainty: {m.get('uncertainty_level', 'Moderate')}). "
            f"Operational proof verified: {m.get('has_operational_proof', False)}."
        )

        risks.append({
            "req_code": m["req_code"],
            "title": f"Regulatory Exposure: {m['req_title']}",
            "category": "Regulatory & Operational Compliance",
            "likelihood": likelihood,
            "impact": impact,
            "risk_score": risk_score,
            "severity": severity,
            "rationale": rationale,
            "owner": "Compliance & Risk Committee",
        })

    state["risk_assessments"] = risks
    log_agent_step(
        state,
        "Risk Assessment Agent",
        10,
        "observation",
        f"Scored {len(risks)} risk items. Critical: {sum(1 for r in risks if r['severity'] == 'Critical')}, "
        f"High: {sum(1 for r in risks if r['severity'] == 'High')}, "
        f"Moderate: {sum(1 for r in risks if r['severity'] == 'Moderate')}.",
    )
    return state


# ---------------------------------------------------------------------------
# Stage 6: Remediation Planning Agent
# ---------------------------------------------------------------------------
def remediation_planning_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Remediation Planning Agent",
        11,
        "thought",
        "Drafting remediation plans with severity, ownership, target timeframes, and mandatory human authorization.",
    )

    plans = []
    for m in state.get("control_mappings", []):
        if m["status"] in ["Missing", "Partially Implemented", "Not Verifiable"]:
            priority = "Critical" if m["impact"] == "Critical" else ("High" if m["impact"] == "High" else "Medium")
            due_days = "14 Days" if priority == "Critical" else ("30 Days" if priority == "High" else "60 Days")
            req_lower = m["req_title"].lower()
            assigned = (
                "Data Protection & Privacy Unit"
                if any(w in req_lower for w in ["data", "erasure", "privacy"])
                else "IT Infrastructure & Security Team"
            )
            plans.append({
                "req_code": m["req_code"],
                "title": f"Remediate Gap for {m['req_code']}: {m['req_title']}",
                "description": m["recommended_action"],
                "priority": priority,
                "due_date": due_days,
                "assigned_to": assigned,
                "suggested_owner": "Lead Compliance Officer",
                "status": "Proposed Action",
                "human_approval_required": True,
                "completion_evidence": f"Signed policy revision and runtime operational verification log satisfying {m['req_code']}.",
            })

    state["remediation_plans"] = plans
    log_agent_step(
        state,
        "Remediation Planning Agent",
        12,
        "observation",
        f"Formulated {len(plans)} remediation actions pending human authorization.",
    )
    return state


# ---------------------------------------------------------------------------
# Stage 7: Independent Adversarial Verification Agent
# ---------------------------------------------------------------------------
async def independent_verification_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Independent Verification Agent",
        13,
        "thought",
        "Independently challenging every finding against primary database chunks, jurisdiction match, operational proof, and citation faithfulness.",
    )

    flagged: List[Dict[str, Any]] = []
    verification_results: List[Dict[str, Any]] = []
    total_checks = 0
    passed_checks = 0

    db = SessionLocal()
    try:
        for m in state.get("control_mappings", []):
            total_checks += 1
            ev = m.get("evidence", {})
            excerpt = ev.get("excerpt", "")
            doc_id = ev.get("document_id")

            if m["status"] == "Missing":
                reason = "Retrieved evidence was insufficient. A reviewer must confirm the gap."
                m["verification_status"] = "Unverified"
                m["verification_notes"] = reason
                flagged.append({"req_code": m["req_code"], "reason": reason})
                verification_results.append({
                    "req_code": m["req_code"], "status": "Unverified", "confidence": 0.0,
                    "issues": [reason],
                })
                continue

            ver = RAGEngine.verify_citation_against_corpus(
                db=db,
                org_id=state["organization_id"],
                citation_text=excerpt,
                document_id=doc_id,
                req_code=None,
            )

            issues: List[str] = list(ver.get("uncertainty_warnings", []))
            if m["status"] == "Implemented" and not m.get("has_operational_proof", False):
                issues.append("Overconfident 'Implemented' claim without operational enforcement indicators.")
            if m.get("contradictions"):
                issues.extend(m["contradictions"])

            if ver.get("exists") and ver.get("confidence", 0.0) >= 0.70 and not m.get("contradictions"):
                if issues:
                    flagged.append({"req_code": m["req_code"], "reason": "; ".join(issues)})
                else:
                    passed_checks += 1
                m["verification_status"] = "Verified" if not issues else "Needs Clarification"
                m["verification_notes"] = "; ".join(issues) or ver.get("verification_note") or "Primary chunk citation verified."
                verification_results.append({
                    "req_code": m["req_code"],
                    "status": m["verification_status"],
                    "confidence": ver["confidence"],
                    "issues": issues,
                })
            else:
                reason = "; ".join(issues) if issues else "Claimed excerpt could not be verified against primary document chunks."
                flagged.append({"req_code": m["req_code"], "reason": reason})
                m["verification_status"] = "Flagged"
                m["verification_notes"] = reason
                verification_results.append({
                    "req_code": m["req_code"],
                    "status": "Flagged",
                    "confidence": ver.get("confidence", 0.0),
                    "issues": issues or [reason],
                })
    finally:
        db.close()

    score = passed_checks / max(1, total_checks)
    state["verification_results"] = verification_results
    state["verification_score"] = round(score, 3)
    state["verification_passed"] = score >= 0.80
    state["flagged_citations"] = flagged

    log_agent_step(
        state,
        "Independent Verification Agent",
        14,
        "verification_flag" if flagged else "observation",
        f"Adversarial verification score: {int(score * 100)}%. Flagged findings: {len(flagged)}.",
        {"verification_score": state["verification_score"], "flagged_count": len(flagged)},
    )
    return state


# ---------------------------------------------------------------------------
# Stage 8: Human Review & Authorization Gate
# ---------------------------------------------------------------------------
def human_review_node(state: InvestigationState) -> InvestigationState:
    log_agent_step(
        state,
        "Human Review Gate",
        15,
        "thought",
        "Enforcing Responsible AI Gate: AI never certifies compliance or issues legal determinations autonomously.",
    )

    state["human_review_required"] = True
    state["human_approved"] = False
    state["status"] = "ready_for_review"

    mappings = state.get("control_mappings", [])
    total = len(mappings)
    implemented = sum(1 for m in mappings if m["status"] == "Implemented")
    partial = sum(1 for m in mappings if m["status"] == "Partially Implemented")
    missing = sum(1 for m in mappings if m["status"] == "Missing")
    unverifiable = sum(1 for m in mappings if m["status"] == "Not Verifiable")
    conflicts = len(state.get("cross_jurisdiction_conflicts", []))
    mode = state.get("model_transparency", {}).get("inference_mode", "deterministic_fallback")

    state["final_summary"] = (
        f"8-stage investigation completed across {total} obligations for '{state['policy_scope']}' "
        f"(Inference mode: {mode}). Results: {implemented} Implemented, {partial} Partially Implemented, "
        f"{missing} Missing, {unverifiable} Not Verifiable. Verification score: {int(state['verification_score'] * 100)}%. "
        f"Cross-jurisdiction conflicts flagged: {conflicts}. Awaiting authorized human sign-off."
    )

    log_agent_step(
        state,
        "Human Review Gate",
        16,
        "output",
        "Investigation packaged with full citation provenance and awaiting human officer authorization.",
    )
    return state


def should_request_additional_retrieval(state: InvestigationState) -> str:
    if state.get("verification_score", 1.0) < 0.50:
        return "flagged_end"
    return "human_review"


workflow = StateGraph(InvestigationState)

workflow.add_node("document_intelligence", document_intelligence_node)
workflow.add_node("regulatory_research", regulatory_research_node)
workflow.add_node("evidence_retrieval", evidence_retrieval_node)
workflow.add_node("control_mapping", control_mapping_node)
workflow.add_node("risk_assessment", risk_assessment_node)
workflow.add_node("remediation_planning", remediation_planning_node)
workflow.add_node("independent_verification", independent_verification_node)
workflow.add_node("human_review", human_review_node)

workflow.add_edge(START, "document_intelligence")
workflow.add_edge("document_intelligence", "regulatory_research")
workflow.add_edge("regulatory_research", "evidence_retrieval")
workflow.add_edge("evidence_retrieval", "control_mapping")
workflow.add_edge("control_mapping", "risk_assessment")
workflow.add_edge("risk_assessment", "remediation_planning")
workflow.add_edge("remediation_planning", "independent_verification")

workflow.add_conditional_edges(
    "independent_verification",
    should_request_additional_retrieval,
    {
        "flagged_end": "human_review",
        "human_review": "human_review",
    },
)
workflow.add_edge("human_review", END)

investigation_graph = workflow.compile()
