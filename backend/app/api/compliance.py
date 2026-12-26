import time
from app.services.legal_reasoning import LegalReasoningEngine
import json
from fastapi.responses import StreamingResponse
from datetime import datetime, timezone
from typing import List, Optional
from app.models.all_models import Document
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.all_models import (
    ComplianceAssessment,
    ComplianceFinding,
    Evidence,
    RiskAssessment,
    RemediationTask,
    AgentRun,
    AgentMessage,
    AuditLog,
    Control,
    RegulatorySource,
    Requirement,
    User,
)
from app.schemas.schemas import (
    ComplianceAssessmentResponse,
    ComplianceFindingResponse,
    RunInvestigationRequest,
    FindingStatusUpdate,
)
from app.api.deps import get_current_org, get_current_user, require_roles
from app.agents.workflow import investigation_graph
from app.agents.state import InvestigationState
from app.services.knowledge_graph import JusticeKnowledgeGraphService

router = APIRouter(prefix="/compliance", tags=["Compliance Gap Analyzer & Investigation"])


@router.get("/assessments", response_model=List[ComplianceAssessmentResponse])
def list_assessments(
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    return (
        db.query(ComplianceAssessment)
        .filter(ComplianceAssessment.organization_id == org.id)
        .order_by(ComplianceAssessment.created_at.desc())
        .all()
    )


@router.get("/assessments/{assessment_id}", response_model=ComplianceAssessmentResponse)
def get_assessment(
    assessment_id: str,
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    assessment = (
        db.query(ComplianceAssessment)
        .filter(
            ComplianceAssessment.id == assessment_id,
            ComplianceAssessment.organization_id == org.id,
        )
        .first()
    )
    if not assessment:
        raise HTTPException(status_code=404, detail="Compliance assessment not found")
    return assessment


@router.post("/investigate", response_model=ComplianceAssessmentResponse)
async def run_compliance_investigation(
    request: Request,
    payload: RunInvestigationRequest,
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer", "Risk Analyst"])),
    db: Session = Depends(get_db),
):
    """
    Triggers the 8-stage LangGraph + MCP multi-agent governance workflow.
    """
    start_time = time.time()
    source = db.query(RegulatorySource).filter(RegulatorySource.id == payload.regulatory_source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Unknown regulatory source")
    if not db.query(Requirement.id).filter_by(source_id=source.id).first():
        raise HTTPException(status_code=422, detail="This source has no requirements to assess")
    source_id, source_title = source.id, source.title

    initial_state: InvestigationState = {
        "investigation_id": f"inv-{int(time.time())}",
        "organization_id": org.id,
        "actor_user_id": user.id,
        "policy_scope": payload.policy_scope,
        "regulatory_source_id": source_id,
        "document_ids": payload.document_ids or [],
        "jurisdiction": payload.jurisdiction or (source.jurisdiction if source else org.jurisdiction),
        "use_mcp_client": True,
        "extracted_policies": [],
        "retrieved_requirements": [],
        "cross_jurisdiction_conflicts": [],
        "evidence_retrieval_results": [],
        "mcp_invocations": [],
        "control_mappings": [],
        "risk_assessments": [],
        "remediation_plans": [],
        "verification_results": [],
        "verification_passed": True,
        "verification_score": 1.0,
        "flagged_citations": [],
        "human_review_required": True,
        "human_approved": False,
        "model_transparency": {},
        "execution_trace": [],
        "final_summary": "",
        "status": "processing",
        "error": None,
    }

    def persist(final_state):
        latency_ms = int((time.time() - start_time) * 1000)

        agent_run = AgentRun(
            organization_id=org.id,
            workflow_name=f"Investigation: {payload.policy_scope}",
            status="completed" if final_state["verification_passed"] else "flagged_verification",
            input_params={
                "policy_scope": payload.policy_scope,
                "regulatory_source": source_title,
                "document_ids": payload.document_ids,
                "jurisdiction": initial_state["jurisdiction"],
            },
            output_data={
                "final_summary": final_state["final_summary"],
                "model_transparency": final_state.get("model_transparency", {}),
                "mcp_invocations": final_state.get("mcp_invocations", []),
                "cross_jurisdiction_conflicts": final_state.get("cross_jurisdiction_conflicts", []),
            },
            verification_score=final_state["verification_score"],
            latency_ms=latency_ms,
            completed_at=datetime.now(timezone.utc),
        )
        db.add(agent_run)
        db.flush()

        for msg in final_state.get("execution_trace", []):
            db.add(
                AgentMessage(
                    run_id=agent_run.id,
                    agent_name=msg["agent_name"],
                    step_order=msg["step_order"],
                    message_type=msg["message_type"],
                    content=msg["content"],
                    metadata_json=msg.get("metadata", {}),
                )
            )

        mappings = final_state.get("control_mappings", [])
        total_reqs = len(mappings)
        compliant = sum(1 for m in mappings if m["status"] == "Implemented")
        partial = sum(1 for m in mappings if m["status"] == "Partially Implemented")
        missing = sum(1 for m in mappings if m["status"] == "Missing")
        score = round((compliant * 100.0 + partial * 50.0) / max(1, total_reqs), 1)

        assessment = ComplianceAssessment(
            organization_id=org.id,
            title=f"Investigation: {payload.policy_scope} vs {source_title}",
            scope_jurisdiction=source_title,
            status="in_review",
            overall_score=score,
            total_requirements=total_reqs,
            compliant_count=compliant,
            partial_count=partial,
            missing_count=missing,
            unverified_count=sum(m["status"] == "Not Verifiable" for m in mappings),
            agent_execution_id=agent_run.id,
            assessment_summary=final_state["final_summary"],
            known_limitations=(
                "Scope limited to currently indexed documents and configured active requirements. "
                "Static policy checks do not replace runtime configuration/log sampling; human sign-off required."
            ),
        )
        db.add(assessment)
        db.flush()

        # Snapshot the in-scope fingerprints at assessment time.
        source_ids = {(m.get("evidence") or {}).get("document_id") for m in mappings} - {None}
        sources = {d.id: d for d in db.query(Document).filter(
            Document.organization_id == org.id, Document.id.in_(source_ids)
        )} if source_ids else {}
        for m in mappings:
            ctrl = (
                db.query(Control)
                .filter(
                    Control.organization_id == org.id,
                    Control.title.ilike(f"%{payload.policy_scope}%"),
                )
                .first()
            )

            finding = ComplianceFinding(
                assessment_id=assessment.id,
                organization_id=org.id,
                requirement_id=m["requirement_id"],
                control_id=ctrl.id if ctrl else None,
                status=m["status"],
                confidence=m["confidence"],
                impact=m["impact"],
                explanation=m["explanation"],
                recommended_action=m["recommended_action"],
                verification_status=m.get("verification_status", "Unverified"),
                verification_notes=m.get("verification_notes", ""),
                human_review_status="Pending",
                human_reviewer=None,
            )
            db.add(finding)
            db.flush()

            ev_data = m.get("evidence") or {}
            source = sources.get(ev_data.get("document_id"))
            if source:
                ev = Evidence(
                    finding_id=finding.id,
                    document_id=source.id,
                    document_sha256=source.sha256_hash,
                    document_integrity_status=source.integrity_status,
                    document_name=ev_data.get("document_name", "Policy Document"),
                    chunk_id=ev_data.get("chunk_id"),
                    page_number=ev_data.get("page_number", 1),
                    section_title=ev_data.get("section_title", "Section"),
                    excerpt=ev_data.get("excerpt", ""),
                    confidence_score=m["confidence"],
                    verification_passed=m.get("verification_status") == "Verified",
                )
                db.add(ev)

            risk_item = next(
                (r for r in final_state.get("risk_assessments", []) if r["req_code"] == m["req_code"]),
                None,
            )
            if risk_item:
                db.add(
                    RiskAssessment(
                        organization_id=org.id,
                        finding_id=finding.id,
                        title=risk_item["title"],
                        category=risk_item["category"],
                        likelihood=risk_item["likelihood"],
                        impact=risk_item["impact"],
                        risk_score=risk_item["risk_score"],
                        severity=risk_item["severity"],
                        rationale=risk_item["rationale"],
                        owner=risk_item["owner"],
                        status="Identified",
                    )
                )

            rem_item = next(
                (p for p in final_state.get("remediation_plans", []) if p["req_code"] == m["req_code"]),
                None,
            )
            if rem_item:
                db.add(
                    RemediationTask(
                        organization_id=org.id,
                        finding_id=finding.id,
                        title=rem_item["title"],
                        description=rem_item["description"],
                        priority=rem_item["priority"],
                        due_date=rem_item["due_date"],
                        status="Proposed Action",
                        assigned_to=rem_item["assigned_to"],
                        suggested_owner=rem_item["suggested_owner"],
                        completion_evidence=rem_item["completion_evidence"],
                        approval_status="Pending Review",
                    )
                )

        db.add(
            AuditLog(
                organization_id=org.id,
                user_id=user.id,
                user_email=user.email,
                action="INVESTIGATION_EXECUTED",
                resource_type="ComplianceAssessment",
                resource_id=assessment.id,
                details={
                    "scope": payload.policy_scope,
                    "score": score,
                    "agent_run_id": agent_run.id,
                    "verification_score": final_state["verification_score"],
                    "mcp_invocations": final_state.get("mcp_invocations", []),
                },
            )
        )
        db.flush()
        JusticeKnowledgeGraphService.sync_organization_graph(db, org.id)
        db.commit()
        db.refresh(assessment)
        return assessment

    if "application/x-ndjson" in request.headers.get("accept", ""):
        async def stream():
            try:
                last_step = 0
                async for state in investigation_graph.astream(initial_state, stream_mode="values"):
                    for event in state.get("execution_trace", []):
                        if event["step_order"] > last_step:
                            last_step = event["step_order"]
                            yield json.dumps({"stage": event["agent_name"], "step": last_step}) + "\n"
                saved = ComplianceAssessmentResponse.model_validate(persist(state))
                yield '{"result":' + saved.model_dump_json() + '}\n'
            except Exception:
                db.rollback()
                yield '{"error":"Investigation failed. Refresh assessments before retrying."}\n'
        return StreamingResponse(stream(), media_type="application/x-ndjson",
                                 headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})

    try:
        return persist(await investigation_graph.ainvoke(initial_state))
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Multi-agent investigation failed") from exc


@router.get("/findings", response_model=List[ComplianceFindingResponse])
def list_findings(
    status_filter: Optional[str] = Query(None),
    review_status: Optional[str] = Query(None),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    query = db.query(ComplianceFinding).filter(ComplianceFinding.organization_id == org.id)
    if status_filter:
        query = query.filter(ComplianceFinding.status == status_filter)
    if review_status:
        query = query.filter(ComplianceFinding.human_review_status == review_status)
    # Annotate stored assessments without rewriting historical decisions.
    results = []
    for row in query.order_by(ComplianceFinding.created_at.desc()).all():
        item = ComplianceFindingResponse.model_validate(row)
        if item.requirement and item.evidence_items:
            item.evidence_warning = LegalReasoningEngine.relevance_issue(
                item.requirement.model_dump(), item.evidence_items[0].excerpt or ""
            )
        results.append(item)
    return results


@router.patch("/findings/{finding_id}/review", response_model=ComplianceFindingResponse)
def review_finding(
    finding_id: str,
    payload: FindingStatusUpdate,
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer"])),
    db: Session = Depends(get_db),
):
    finding = (
        db.query(ComplianceFinding)
        .filter(
            ComplianceFinding.id == finding_id,
            ComplianceFinding.organization_id == org.id,
        )
        .first()
    )
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found")

    if (finding.requirement and finding.evidence_items
            and (payload.human_review_status == "Approved" or payload.override_status == "Implemented")):
        issue = LegalReasoningEngine.relevance_issue(
            {"title": finding.requirement.title, "req_code": finding.requirement.req_code},
            finding.evidence_items[0].excerpt or "",
        )
        if issue:
            raise HTTPException(422, "Unsupported citation. Re-run the investigation with relevant evidence.")
    if not (payload.human_review_notes or "").strip():
        raise HTTPException(status_code=422, detail="Review notes are required")
    if (payload.human_review_status == "Overridden") != bool(payload.override_status):
        raise HTTPException(status_code=422, detail="Only overrides require a replacement status")
    finding.human_review_status = payload.human_review_status
    finding.human_reviewer = user.full_name
    finding.human_review_notes = payload.human_review_notes

    if payload.override_status:
        finding.status = payload.override_status
        db.flush()
        assessment = db.query(ComplianceAssessment).filter_by(
            id=finding.assessment_id, organization_id=org.id
        ).with_for_update().one()
        statuses = [row.status for row in db.query(ComplianceFinding.status).filter_by(
            assessment_id=assessment.id, organization_id=org.id
        )]
        assessment.total_requirements = len(statuses)
        assessment.compliant_count = statuses.count("Implemented")
        assessment.partial_count = statuses.count("Partially Implemented")
        assessment.missing_count = statuses.count("Missing")
        assessment.unverified_count = statuses.count("Not Verifiable")
        assessment.overall_score = round(
            (100 * assessment.compliant_count + 50 * assessment.partial_count) / len(statuses), 1
        )
        assessment.assessment_summary = (
            f"Updated after human review. {assessment.compliant_count} implemented, "
            f"{assessment.partial_count} partial, {assessment.missing_count} missing, "
            f"{assessment.unverified_count} not verifiable."
        )

    db.add(
        AuditLog(
            organization_id=org.id,
            user_id=user.id,
            user_email=user.email,
            action="FINDING_HUMAN_REVIEW",
            resource_type="ComplianceFinding",
            resource_id=finding.id,
            details={
                "status": finding.human_review_status,
                "reviewer": finding.human_reviewer,
                "override": payload.override_status,
            },
        )
    )
    db.flush()
    JusticeKnowledgeGraphService.sync_organization_graph(db, org.id)
    db.commit()
    db.refresh(finding)
    return finding
