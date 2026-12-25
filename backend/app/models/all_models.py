import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Text, Integer, Float, Boolean, DateTime, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


# -------------------------------------------------------------
# 1. Organization & User Management (Multi-Tenant RBAC)
# -------------------------------------------------------------

class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    slug = Column(String(100), unique=True, index=True, nullable=False)
    domain = Column(String(255), nullable=True)
    jurisdiction = Column(String(100), default="Bangladesh / Global", nullable=False)
    industry = Column(String(100), default="Financial & Trust Services", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    # Relationships
    members = relationship("OrganizationMember", back_populates="organization", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="organization", cascade="all, delete-orphan")
    regulatory_sources = relationship("RegulatorySource", back_populates="organization", cascade="all, delete-orphan")
    controls = relationship("Control", back_populates="organization", cascade="all, delete-orphan")
    assessments = relationship("ComplianceAssessment", back_populates="organization", cascade="all, delete-orphan")
    risks = relationship("RiskAssessment", back_populates="organization", cascade="all, delete-orphan")
    remediations = relationship("RemediationTask", back_populates="organization", cascade="all, delete-orphan")
    agent_runs = relationship("AgentRun", back_populates="organization", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="organization", cascade="all, delete-orphan")


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    system_role = Column(String(50), default="Viewer")
    is_active = Column(Boolean, default=True)
    avatar_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    memberships = relationship("OrganizationMember", back_populates="user", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user")


class OrganizationMember(Base):
    __tablename__ = "organization_members"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    role = Column(String(50), default="Viewer", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    user = relationship("User", back_populates="memberships")
    organization = relationship("Organization", back_populates="members")


# -------------------------------------------------------------
# 2. Document Intelligence & Chunking (RAG Storage)
# -------------------------------------------------------------

class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    file_size = Column(Integer, default=0)
    file_path = Column(String(500), nullable=False)
    category = Column(String(100), default="Internal Policy")
    source_authority_tier = Column(String(64), default="internal_policy")
    jurisdiction = Column(String(100), default="Bangladesh")
    language = Column(String(20), default="en")
    effective_date = Column(String(50), nullable=True)
    status = Column(String(50), default="uploaded")
    page_count = Column(Integer, default=1)
    chunk_count = Column(Integer, default=0)
    sha256_hash = Column(String(64))
    hash_algorithm = Column(String(16))
    integrity_status = Column(String(32), default="NOT VERIFIED")
    last_verified_at = Column(DateTime(timezone=True))
    doc_metadata = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    organization = relationship("Organization", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")
    versions = relationship("DocumentVersion", back_populates="document", cascade="all, delete-orphan")


class DocumentVersion(Base):
    __tablename__ = "document_versions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    version_number = Column(String(20), default="1.0")
    change_summary = Column(Text, nullable=True)
    file_path = Column(String(500), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    document = relationship("Document", back_populates="versions")


class DocumentChunk(Base):
    __tablename__ = "document_chunks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    clean_text = Column(Text, nullable=True)
    page_number = Column(Integer, default=1)
    section_title = Column(String(255), nullable=True)
    token_count = Column(Integer, default=0)
    embedding = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    document = relationship("Document", back_populates="chunks")


# -------------------------------------------------------------
# 3. Regulatory Knowledge Hub & Justice Knowledge Layer
# -------------------------------------------------------------

class RegulatorySource(Base):
    __tablename__ = "regulatory_sources"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    code = Column(String(50), nullable=False)
    jurisdiction = Column(String(100), default="Bangladesh")
    issuing_authority = Column(String(255), default="Bangladesh Bank")
    source_authority_tier = Column(String(64), default="regulation")
    official_url = Column(String(500), nullable=True)
    language = Column(String(20), default="en")
    publication_date = Column(String(50), nullable=True)
    effective_date = Column(String(50), nullable=True)
    last_verified_at = Column(String(50), nullable=True)
    freshness_status = Column(String(50), default="Current")
    version = Column(String(50), default="1.0")
    category = Column(String(100), default="Cybersecurity & Data Privacy")
    description = Column(Text, nullable=True)
    is_synthetic = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    organization = relationship("Organization", back_populates="regulatory_sources")
    requirements = relationship("Requirement", back_populates="source", cascade="all, delete-orphan")


class Requirement(Base):
    __tablename__ = "requirements"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    source_id = Column(String(36), ForeignKey("regulatory_sources.id", ondelete="CASCADE"), nullable=False, index=True)
    req_code = Column(String(50), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    domain = Column(String(100), default="Access Control")
    severity = Column(String(50), default="High")
    full_text = Column(Text, nullable=True)
    parent_law = Column(String(255), nullable=True)
    effective_date = Column(String(50), nullable=True)
    section_ref = Column(String(120), nullable=True)
    jurisdiction = Column(String(100), default="Bangladesh")
    title_bn = Column(String(255), nullable=True)
    description_bn = Column(Text, nullable=True)
    is_official_translation = Column(Boolean, default=False)
    operational_indicators = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    source = relationship("RegulatorySource", back_populates="requirements")
    mappings = relationship("ControlMapping", back_populates="requirement", cascade="all, delete-orphan")
    findings = relationship("ComplianceFinding", back_populates="requirement")


class JurisdictionConflict(Base):
    __tablename__ = "jurisdiction_conflicts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    conflict_code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    jurisdiction_a = Column(String(100), nullable=False)
    req_code_a = Column(String(64), nullable=False)
    jurisdiction_b = Column(String(100), nullable=False)
    req_code_b = Column(String(64), nullable=False)
    conflict_summary = Column(Text, nullable=False)
    legal_resolution_note = Column(Text, nullable=False)
    requires_human_counsel = Column(Boolean, default=True)
    severity = Column(String(50), default="High")
    created_at = Column(DateTime(timezone=True), default=utc_now)


# -------------------------------------------------------------
# 4. Internal Controls & Mappings
# -------------------------------------------------------------

class Control(Base):
    __tablename__ = "controls"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    control_code = Column(String(50), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(100), default="Security Operations")
    implementation_status = Column(String(50), default="Implemented")
    owner = Column(String(100), default="CISO Office")
    policy_reference = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    organization = relationship("Organization", back_populates="controls")
    mappings = relationship("ControlMapping", back_populates="control", cascade="all, delete-orphan")
    findings = relationship("ComplianceFinding", back_populates="control")


class ControlMapping(Base):
    __tablename__ = "control_mappings"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    requirement_id = Column(String(36), ForeignKey("requirements.id", ondelete="CASCADE"), nullable=False)
    control_id = Column(String(36), ForeignKey("controls.id", ondelete="CASCADE"), nullable=False)
    alignment_score = Column(Float, default=1.0)
    mapping_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    requirement = relationship("Requirement", back_populates="mappings")
    control = relationship("Control", back_populates="mappings")


# -------------------------------------------------------------
# 5. Compliance Assessments, Findings & Evidence
# -------------------------------------------------------------

class ComplianceAssessment(Base):
    __tablename__ = "compliance_assessments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    scope_jurisdiction = Column(String(100), default="Bangladesh Bank ICT Guidelines")
    status = Column(String(50), default="in_review")
    overall_score = Column(Float, nullable=False)
    total_requirements = Column(Integer, default=0)
    compliant_count = Column(Integer, default=0)
    partial_count = Column(Integer, default=0)
    missing_count = Column(Integer, default=0)
    unverified_count = Column(Integer, default=0)
    agent_execution_id = Column(String(36), nullable=True)
    assessment_summary = Column(Text, nullable=True)
    known_limitations = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    organization = relationship("Organization", back_populates="assessments")
    findings = relationship("ComplianceFinding", back_populates="assessment", cascade="all, delete-orphan")


class ComplianceFinding(Base):
    __tablename__ = "compliance_findings"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    assessment_id = Column(String(36), ForeignKey("compliance_assessments.id", ondelete="CASCADE"), nullable=False, index=True)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    requirement_id = Column(String(36), ForeignKey("requirements.id", ondelete="SET NULL"), nullable=True)
    control_id = Column(String(36), ForeignKey("controls.id", ondelete="SET NULL"), nullable=True)

    status = Column(String(50), default="Partially Implemented", nullable=False)
    confidence = Column(Float, default=0.0)
    impact = Column(String(50), default="High")
    explanation = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    verification_status = Column(String(50), default="Unverified")
    verification_notes = Column(Text, nullable=True)
    human_review_status = Column(String(50), default="Pending")
    human_reviewer = Column(String(100), nullable=True)
    human_review_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    assessment = relationship("ComplianceAssessment", back_populates="findings")
    requirement = relationship("Requirement", back_populates="findings")
    control = relationship("Control", back_populates="findings")
    evidence_items = relationship("Evidence", back_populates="finding", cascade="all, delete-orphan")
    risk = relationship("RiskAssessment", back_populates="finding", uselist=False)
    remediation_task = relationship("RemediationTask", back_populates="finding", uselist=False)


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    finding_id = Column(String(36), ForeignKey("compliance_findings.id", ondelete="CASCADE"), nullable=False, index=True)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    document_sha256 = Column(String(64))
    document_integrity_status = Column(String(32))
    document_name = Column(String(255), nullable=False)
    chunk_id = Column(String(36), nullable=True)
    page_number = Column(Integer, default=1)
    section_title = Column(String(255), nullable=True)
    excerpt = Column(Text, nullable=False)
    confidence_score = Column(Float, default=0.0)
    verification_passed = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    finding = relationship("ComplianceFinding", back_populates="evidence_items")


# -------------------------------------------------------------
# 6. Risk Intelligence Center (1-5 Scale Matrix)
# -------------------------------------------------------------

class RiskAssessment(Base):
    __tablename__ = "risk_assessments"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    finding_id = Column(String(36), ForeignKey("compliance_findings.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    category = Column(String(100), default="Operational Compliance")
    likelihood = Column(Integer, default=3)
    impact = Column(Integer, default=4)
    risk_score = Column(Integer, default=12)
    severity = Column(String(50), default="High")
    rationale = Column(Text, nullable=False)
    owner = Column(String(100), default="Risk Committee")
    status = Column(String(50), default="Identified")
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    organization = relationship("Organization", back_populates="risks")
    finding = relationship("ComplianceFinding", back_populates="risk")


# -------------------------------------------------------------
# 7. Remediation Management & Approval Workflows
# -------------------------------------------------------------

class RemediationTask(Base):
    __tablename__ = "remediation_tasks"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    finding_id = Column(String(36), ForeignKey("compliance_findings.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    priority = Column(String(50), default="High")
    due_date = Column(String(50), nullable=True)
    status = Column(String(50), default="Proposed Action")
    assigned_to = Column(String(100), default="IT Infrastructure Team")
    suggested_owner = Column(String(100), default="Lead Compliance Officer")
    completion_evidence = Column(Text, nullable=True)
    approval_status = Column(String(50), default="Pending Review")
    approved_by = Column(String(100), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    organization = relationship("Organization", back_populates="remediations")
    finding = relationship("ComplianceFinding", back_populates="remediation_task")


# -------------------------------------------------------------
# 8. Multi-Agent Orchestration & Execution Tracing
# -------------------------------------------------------------

class AgentRun(Base):
    __tablename__ = "agent_runs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    workflow_name = Column(String(100), default="Compliance Investigation Workflow")
    status = Column(String(50), default="running")
    input_params = Column(JSON, default=dict)
    output_data = Column(JSON, default=dict)
    verification_score = Column(Float, default=0.0)
    latency_ms = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), default=utc_now)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    organization = relationship("Organization", back_populates="agent_runs")
    messages = relationship("AgentMessage", back_populates="run", cascade="all, delete-orphan", order_by="AgentMessage.step_order")


class AgentMessage(Base):
    __tablename__ = "agent_messages"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    run_id = Column(String(36), ForeignKey("agent_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    agent_name = Column(String(100), nullable=False)
    step_order = Column(Integer, default=1)
    message_type = Column(String(50), default="thought")
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)
    timestamp = Column(DateTime(timezone=True), default=utc_now)

    run = relationship("AgentRun", back_populates="messages")


# -------------------------------------------------------------
# 9. Prompt Library, Safety Guardrails & Versioning
# -------------------------------------------------------------

class PromptTemplate(Base):
    __tablename__ = "prompt_templates"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(100), nullable=False)
    version = Column(String(20), default="1.0.0")
    category = Column(String(50), default="Verification")
    template_text = Column(Text, nullable=False)
    input_variables = Column(JSON, default=list)
    description = Column(Text, nullable=True)
    defense_rules = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


# -------------------------------------------------------------
# 10. Audit Logging & Evaluation Metrics
# -------------------------------------------------------------

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    user_email = Column(String(255), nullable=True)
    action = Column(String(100), nullable=False)
    resource_type = Column(String(100), nullable=False)
    resource_id = Column(String(100), nullable=True)
    details = Column(JSON, default=dict)
    ip_address = Column(String(50), default="127.0.0.1")
    created_at = Column(DateTime(timezone=True), default=utc_now)

    organization = relationship("Organization", back_populates="audit_logs")
    user = relationship("User", back_populates="audit_logs")


class EvaluationRun(Base):
    __tablename__ = "evaluation_runs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    total_scenarios = Column(Integer, nullable=False)
    precision_at_k = Column(Float, nullable=False)
    citation_accuracy = Column(Float, nullable=False)
    faithfulness_score = Column(Float, nullable=False)
    gap_detection_f1 = Column(Float, nullable=False)
    risk_consistency = Column(Float, nullable=False)
    avg_latency_ms = Column(Integer, nullable=False)
    token_usage_avg = Column(Integer, nullable=False)
    pass_rate = Column(Float, nullable=False)
    results_json = Column(JSON, default=dict)
    methodology = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)


# -------------------------------------------------------------
# 11. Justice Knowledge Graph (Provenance-Preserving)
# -------------------------------------------------------------

class KGNode(Base):
    __tablename__ = "kg_nodes"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, index=True)
    node_type = Column(String(64), nullable=False, index=True)
    # Regulation, Provision, Obligation, Organization, Policy, Evidence, Finding, Risk, Remediation
    label = Column(String(255), nullable=False)
    label_bn = Column(String(255), nullable=True)
    jurisdiction = Column(String(100), nullable=True)
    authority_tier = Column(String(64), nullable=True)
    provenance = Column(String(32), default="verified", nullable=False)  # verified | ai_inferred
    source_ref = Column(String(255), nullable=True)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utc_now)


class KGEdge(Base):
    __tablename__ = "kg_edges"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, index=True)
    source_node_id = Column(String(64), ForeignKey("kg_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    target_node_id = Column(String(64), ForeignKey("kg_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    relation_type = Column(String(64), nullable=False, index=True)
    provenance = Column(String(32), default="verified", nullable=False)  # verified | ai_inferred
    confidence = Column(Float, default=1.0)
    evidence_ref = Column(String(255), nullable=True)
    metadata_json = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utc_now)


# -------------------------------------------------------------
# 12. MCP Ecosystem Keys & Invocation Audit Logs
# -------------------------------------------------------------

class MCPApiKey(Base):
    __tablename__ = "mcp_api_keys"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(120), nullable=False)
    key_prefix = Column(String(32), nullable=False)
    key_hash = Column(String(64), unique=True, nullable=False, index=True)
    role = Column(String(50), default="Compliance Officer")
    scopes = Column(JSON, default=list)  # ["mcp:read", "mcp:analyze", "mcp:evaluate"]
    is_active = Column(Boolean, default=True)
    last_used_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)


class MCPInvocationLog(Base):
    __tablename__ = "mcp_invocation_logs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    organization_id = Column(String(36), nullable=True, index=True)
    client_id = Column(String(120), nullable=False)
    actor_subject = Column(String(255), nullable=True)
    transport = Column(String(50), default="streamable-http")
    operation_type = Column(String(32), nullable=False)  # tool | resource | prompt
    target_name = Column(String(200), nullable=False)
    status = Column(String(32), default="success")  # success | error | denied | rate_limited
    latency_ms = Column(Integer, default=0)
    request_summary = Column(JSON, default=dict)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)


class IndexJob(Base):
    """A document and its pending work are created in the same transaction."""
    __tablename__ = "index_jobs"
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(String(36), nullable=False)
    owner = Column(String(36), nullable=True)
    available_at = Column(Float, nullable=False, default=0, index=True)
    attempts = Column(Integer, nullable=False, default=0)


class WorkerHeartbeat(Base):
    __tablename__ = "worker_heartbeats"
    name = Column(String(32), primary_key=True)
    last_seen = Column(Float, nullable=False)
