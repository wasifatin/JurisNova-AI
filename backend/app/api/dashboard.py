from collections import Counter
from functools import lru_cache
from app.core.config import settings
from app.services.legal_reasoning import LegalReasoningEngine
from app.services.document_processor import DocumentProcessor
from app.services.llm_provider import LLMProviderService
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.models.all_models import (
    Requirement, Control, ComplianceAssessment, ComplianceFinding,
    RiskAssessment, RemediationTask, AgentRun, AuditLog
)
from app.api.deps import get_current_org

router = APIRouter(prefix="/dashboard", tags=["Executive Dashboard"])

@router.get("/stats")
def get_dashboard_metrics(
    org = Depends(get_current_org),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    # 1. Total Regulatory Requirements
    total_reqs = db.query(Requirement).count()

    # 2. Controls Breakdown
    total_controls = db.query(Control).filter(Control.organization_id == org.id).count()
    compliant_controls = db.query(Control).filter(
        Control.organization_id == org.id,
        Control.implementation_status == "Implemented"
    ).count()
    partial_controls = db.query(Control).filter(
        Control.organization_id == org.id,
        Control.implementation_status == "Partially Implemented"
    ).count()
    missing_controls = db.query(Control).filter(
        Control.organization_id == org.id,
        Control.implementation_status == "Missing"
    ).count()

    # 3. Findings Breakdown
    findings = db.query(ComplianceFinding).filter(ComplianceFinding.organization_id == org.id).all()
    reviews = Counter(f.human_review_status or "Pending" for f in findings)

    # 4. Risks Breakdown
    risks = db.query(RiskAssessment).filter(RiskAssessment.organization_id == org.id).all()
    critical_risks = sum(1 for r in risks if r.severity == "Critical")
    high_risks = sum(1 for r in risks if r.severity == "High")
    moderate_risks = sum(1 for r in risks if r.severity == "Moderate")
    low_risks = sum(1 for r in risks if r.severity == "Low")

    # 5. Remediation Tasks
    remediations = db.query(RemediationTask).filter(RemediationTask.organization_id == org.id).all()
    pending_remediations = sum(1 for r in remediations if r.status not in ("Completed", "Verified", "Rejected"))
    completed_actions = sum(1 for r in remediations if r.status in ["Completed", "Verified"])

    # 6. Overall Compliance Score
    active_assessment = db.query(ComplianceAssessment).filter(
        ComplianceAssessment.organization_id == org.id
    ).order_by(ComplianceAssessment.created_at.desc(), ComplianceAssessment.id.desc()).first()
    overall_compliance_score = active_assessment.overall_score if active_assessment else None

    # 7. Recent Agent Executions
    recent_agent_runs = db.query(AgentRun).filter(
        AgentRun.organization_id == org.id
    ).order_by(AgentRun.started_at.desc()).limit(5).all()

    runs_data = [
        {
            "id": run.id,
            "workflow_name": run.workflow_name,
            "status": run.status,
            "verification_score": run.verification_score,
            "latency_ms": run.latency_ms,
            "started_at": run.started_at.isoformat() if run.started_at else None
        }
        for run in recent_agent_runs
    ]

    # 8. Recent Audit Activities
    recent_audits = db.query(AuditLog).filter(
        AuditLog.organization_id == org.id
    ).order_by(AuditLog.created_at.desc()).limit(6).all()

    audits_data = [
        {
            "id": a.id,
            "action": a.action,
            "user_email": a.user_email or "System Agent",
            "resource_type": a.resource_type,
            "created_at": a.created_at.isoformat() if a.created_at else None
        }
        for a in recent_audits
    ]

    # 9. Upcoming Deadlines
    upcoming_tasks = [
        {
            "id": r.id,
            "title": r.title,
            "priority": r.priority,
            "due_date": r.due_date,
            "assigned_to": r.assigned_to,
            "status": r.status
        }
        for r in [task for task in remediations if task.status not in ("Completed", "Verified", "Rejected")][:4]
    ]

    history = db.query(ComplianceAssessment).filter_by(organization_id=org.id).order_by(
        ComplianceAssessment.created_at.desc(), ComplianceAssessment.id.desc()
    ).limit(12).all()
    compliance_trends = [
        {"month": item.created_at.strftime("%d %b %Y"), "score": item.overall_score,
         "findings": item.total_requirements} for item in reversed(history)
    ]

    # 11. Risk Heatmap Matrix breakdown
    risk_distribution = [
        {"name": "Critical (17-25)", "value": critical_risks, "color": "#EF4444"},
        {"name": "High (10-16)", "value": high_risks, "color": "#F97316"},
        {"name": "Moderate (5-9)", "value": moderate_risks, "color": "#EAB308"},
        {"name": "Low (1-4)", "value": low_risks, "color": "#30ED7B"},
    ]

    return {
        "organization_name": org.name,
        "assessment_scope": active_assessment.scope_jurisdiction if active_assessment else None,
        "jurisdiction": org.jurisdiction,
        "overall_compliance_score": overall_compliance_score,
        "total_requirements": total_reqs,
        "total_controls": total_controls,
        "controls_summary": {
            "compliant": compliant_controls,
            "partial": partial_controls,
            "missing": missing_controls
        },
        "open_compliance_findings": reviews["Pending"],
        "review_counts": {"total": len(findings), **reviews},
        "demo_mode": settings.DEMO_MODE,
        "analysis_runtime": LLMProviderService.get_active_runtime_info(),
        "risks_summary": {
            "critical": critical_risks,
            "high": high_risks,
            "moderate": moderate_risks,
            "low": low_risks
        },
        "remediation_summary": {
            "pending": pending_remediations,
            "completed": completed_actions
        },
        "compliance_trends": compliance_trends,
        "risk_distribution": risk_distribution,
        "recent_agent_runs": runs_data,
        "recent_audits": audits_data,
        "upcoming_deadlines": upcoming_tasks
    }


@lru_cache(maxsize=1)
def sample_review():
    # A read-only exercise, independent of tenant uploads, history and model keys.
    from app.db.demo_integrity import SAMPLES, POLICIES
    name = POLICIES["doc-data-retention-01"]
    pages = DocumentProcessor.process_file(str(SAMPLES / name), "pdf")
    candidates = [
        {**page, "document_name": name, "document_id": "training",
         "text_excerpt": " ".join(page["text"].split())}
        for page in pages
    ]
    questions = [
        ("Storage", "Cryptographic storage of customer PII",
         "Encrypt customer PII, account numbers and transaction payloads at rest using AES-256 and HSM key management."),
        ("UK-GDPR-Art33", "72-hour ICO personal data breach notification",
         "Notify the ICO about a personal data breach within 72 hours."),
    ]
    results = []
    for code, title, description in questions:
        result = LegalReasoningEngine.evaluate_obligation_alignment(
            {"req_code": code, "title": title, "description": description},
            candidates, use_live_llm=False,
        )
        evidence = result["evidence"]
        results.append({
            "code": code, "status": result["status"],
            "excerpt": evidence["excerpt"] if evidence["document_id"] else None,
            "page": evidence["page_number"] if evidence["document_id"] else None,
        })
    return {"source": name, "reviews": results}


@router.get("/walkthrough")
def walkthrough(org=Depends(get_current_org)):
    from fastapi import HTTPException
    if not settings.DEMO_MODE or settings.production:
        raise HTTPException(404, "Demo only")
    return sample_review()
