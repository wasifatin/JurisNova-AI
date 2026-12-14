from typing import TypedDict, List, Dict, Any, Optional


class InvestigationState(TypedDict, total=False):
    """
    Shared typed state for the JurisNova 8-stage LangGraph Justice & Governance pipeline.
    """
    investigation_id: str
    organization_id: str
    actor_user_id: Optional[str]
    policy_scope: str
    regulatory_source_id: str
    document_ids: List[str]
    jurisdiction: str
    use_mcp_client: bool

    # Stage 1: Document Intelligence output
    extracted_policies: List[Dict[str, Any]]

    # Stage 2: Legal & Regulatory Research output
    retrieved_requirements: List[Dict[str, Any]]
    cross_jurisdiction_conflicts: List[Dict[str, Any]]

    # Stage 3: Evidence Retrieval (via MCP) output
    evidence_retrieval_results: List[Dict[str, Any]]
    mcp_invocations: List[Dict[str, Any]]

    # Stage 4: Legal Reasoning & Control Mapping output
    control_mappings: List[Dict[str, Any]]

    # Stage 5: Risk Assessment output
    risk_assessments: List[Dict[str, Any]]

    # Stage 6: Remediation Planning output
    remediation_plans: List[Dict[str, Any]]

    # Stage 7: Independent Verification output
    verification_results: List[Dict[str, Any]]
    verification_passed: bool
    verification_score: float
    flagged_citations: List[Dict[str, Any]]

    # Stage 8: Human Review & Transparency State
    human_review_required: bool
    human_approved: bool
    model_transparency: Dict[str, Any]
    execution_trace: List[Dict[str, Any]]
    final_summary: str
    status: str
    error: Optional[str]
