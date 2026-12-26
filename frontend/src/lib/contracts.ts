import type { components } from "./schema";
export type Dashboard = {
  organization_name: string;
  assessment_scope: string | null;
  jurisdiction: string;
  overall_compliance_score: number | null;
  total_requirements: number;
  total_controls: number;
  controls_summary: { compliant: number; partial: number; missing: number };
  open_compliance_findings: number;
  demo_mode?: boolean;
  review_counts?: Record<string, number>;
  analysis_runtime?: { model: string; inference_mode: string };
  risks_summary: {
    critical: number;
    high: number;
    moderate: number;
    low: number;
  };
  remediation_summary: { pending: number; completed: number };
  compliance_trends: Array<{ month: string; score: number; findings: number }>;
  risk_distribution: Array<{ name: string; value: number; color: string }>;
  recent_agent_runs: Array<{
    id: string;
    workflow_name: string;
    status: string;
    verification_score: number;
    latency_ms: number;
    started_at: string;
  }>;
  recent_audits: Array<{
    id: string;
    action: string;
    user_email: string;
    resource_type: string;
    created_at: string;
  }>;
  upcoming_deadlines: Array<{
    id: string;
    title: string;
    priority: string;
    due_date: string;
    assigned_to: string;
    status: string;
  }>;
};
export type Budget = {
  summary: {
    total_approved_cr: number;
    total_released_cr: number;
    total_spent_cr: number;
    utilization_pct: number;
    fiscal_year: string;
  };
  hero_variance_case: {
    project_name: string;
    project_id: string;
    fiscal_year: string;
    approved_cr: number;
    released_cr: number;
    spent_cr: number;
    financial_progress_pct: number;
    physical_progress_pct: number;
    variance_pp: number;
    variance_label: string;
    neutral_explanation: string;
  };
  department_allocations: Array<{
    id: string;
    department: string;
    approved_cr: number;
    released_cr: number;
    spent_cr: number;
    remaining_cr: number;
    financial_progress_pct: number;
    physical_progress_pct: number;
    variance_pct: number;
    variance_label: string;
  }>;
};
export type Citizen = {
  total_complaints: number;
  filtered_total: number;
  page: number;
  limit: number;
  categories_distribution: Record<string, string | number>;
  monthly_trends: Array<{
    month: string;
    waste: number;
    road: number;
    water: number;
    lighting: number;
    other: number;
  }>;
  cluster_intelligence: {
    cluster_name: string;
    affected_wards: Array<string>;
    total_waste_complaints: number;
    cluster_waste_complaints: number;
    concentration_percentage: number;
    complaint_growth: string;
    resolution_duration_change: string;
    service_performance_drop: string;
    primary_department: string;
    reporting_period: string;
  };
  complaints: Array<{
    id: string;
    ref: string;
    ward: string;
    ward_id: string;
    service: string;
    submission_date: string;
    resolution_date: string;
    duration_days: number;
    priority: string;
    status: string;
    description: string;
    source_ref: string;
    sentiment: string;
    is_cluster: boolean;
  }>;
};
export type WardList = Array<{
  id: string;
  ward_number: number;
  name: string;
  geographic_zone: string;
  population: number;
  health_score: number;
  service_performance_delta: number;
  complaint_growth_delta: number;
  delayed_projects_count: number;
  active_signals_count: number;
  is_anomaly_ward: boolean;
  coordinates: { x: number; y: number };
}>;
export type WardSnapshot = {
  ward: {
    id: string;
    ward_number: number;
    name: string;
    geographic_zone: string;
    population: number;
    health_score: number;
    service_performance_delta: number;
    complaint_growth_delta: number;
    delayed_projects_count: number;
    active_signals_count: number;
    is_anomaly_ward: boolean;
  };
  complaint_distribution: Record<string, string | number>;
  projects: Array<{
    id: string;
    project_code: string;
    name: string;
    status: string;
    planned_physical_progress: number;
    actual_physical_progress: number;
    approved_budget_cr: number;
  }>;
  signals: Array<{
    id: string;
    signal_code: string;
    title: string;
    severity: string;
    priority: string;
    risk_score: number;
    ai_confidence: number;
  }>;
  monthly_metrics: Array<{
    month: string;
    performance: number;
    complaints: number;
    resolution_days: number;
    backlog: number;
  }>;
};
export type SignalList = Array<{
  description: string;
  affected_wards: Array<string>;
  limitations_and_unknowns: Array<string>;
  category: string;
  affected_departments: Array<string>;
  recommended_actions: Array<string>;
  related_projects: Array<string>;
  evidence_graph: {
    nodes: Array<{ id: string; label: string; type: string; count: number }>;
    edges: Array<{ source: string; target: string; label: string }>;
  };
  priority: string;
  related_procurements: Array<string>;
  investigation_status: string;
  severity: string;
  what_changed: Record<string, string | number>;
  created_at: string;
  signal_code: string;
  risk_score: number;
  score_breakdown: Record<string, string | number>;
  id: string;
  ai_confidence: number;
  possible_explanations: Array<string>;
  title: string;
  detection_time: string;
  alternative_explanations: Array<string>;
}>;
export type ProjectList = Array<{
  id: string;
  project_code: string;
  name: string;
  department: string;
  department_id: string;
  service_category: string;
  ward_associations: Array<string>;
  approved_budget_cr: number;
  allocated_budget_cr: number;
  released_amount_cr: number;
  spent_amount_cr: number;
  planned_physical_progress: number;
  actual_physical_progress: number;
  financial_progress: number;
  variance_gap: number;
  start_date: string;
  planned_completion_date: string;
  status: string;
  variance_label: string;
  evidence_references: Array<string>;
}>;
export type ProjectDetails = {
  project: {
    id: string;
    project_code: string;
    name: string;
    department: string;
    department_id: string;
    service_category: string;
    ward_associations: Array<string>;
    approved_budget_cr: number;
    allocated_budget_cr: number;
    released_amount_cr: number;
    spent_amount_cr: number;
    planned_physical_progress: number;
    actual_physical_progress: number;
    financial_progress: number;
    variance_gap: number;
    start_date: string;
    planned_completion_date: string;
    status: string;
    variance_label: string;
    evidence_references: Array<string>;
  };
  milestones: Array<{
    id: string;
    title: string;
    target_date: string;
    actual_date: string;
    status: string;
    delay_days: number;
  }>;
  procurements: Array<{
    id: string;
    ref: string;
    title: string;
    category: string;
    contractor: string;
    contract_amount_cr: number;
    critical_milestone: string;
    status: string;
    delay_months: number;
    notes: string;
  }>;
  budgets: unknown[];
};
export type ProcurementList = Array<{
  id: string;
  ref: string;
  title: string;
  project_id: string;
  project_name: string;
  department: string;
  category: string;
  contractor: string;
  estimated_amount_cr: number;
  contract_amount_cr: number;
  tender_date: string;
  award_date: string;
  start_date: string;
  critical_milestone: string;
  milestone_planned_date: string;
  milestone_actual_date: string;
  status: string;
  delay_duration_months: number;
  neutral_notes: string;
  supporting_records: unknown[];
}>;
export type ActionList = Array<{
  id: string;
  code: string;
  title: string;
  signal_id: string;
  signal_code: string;
  department: string;
  wards: Array<string>;
  priority: string;
  status: string;
  assigned_to: string;
  assigned_role: string;
  due_date: string;
  completion_criteria: string;
  checklist: Array<{
    id: string;
    label: string;
    completed: boolean;
    verified_by: string;
  }>;
  proposed_actions: Array<string>;
  evidence_records: Array<{ id: string; type: string; desc: string }>;
  comments: Array<{
    author: string;
    role: string;
    timestamp: string;
    text: string;
  }>;
  approval_history: Array<{
    step: string;
    approved_by: string;
    status: string;
    timestamp: string;
  }>;
  created_at: string;
  updated_at: string;
}>;
export type Graph = {
  nodes: Array<{
    id: string;
    node_type: string;
    label: string;
    label_bn: string;
    jurisdiction: string;
    authority_tier: string;
    provenance: string;
    source_ref: string;
    metadata: Record<string, string | number>;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    relation_type: string;
    provenance: string;
    confidence: number;
    evidence_ref: string;
  }>;
  summary: {
    total_nodes: number;
    total_edges: number;
    verified_nodes: number;
    ai_inferred_nodes: number;
    verified_edges: number;
    ai_inferred_edges: number;
  };
};
export type Conflicts = Array<{
  id: string;
  conflict_code: string;
  title: string;
  jurisdiction_a: string;
  req_code_a: string;
  jurisdiction_b: string;
  req_code_b: string;
  conflict_summary: string;
  legal_resolution_note: string;
  requires_human_counsel: boolean;
  severity: string;
}>;
export type Members = Array<{
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
}>;
export type Integrity = components["schemas"]["IntegrityResponse"] & { expected_demo_edit?: boolean };
export type Document = components["schemas"]["DocumentResponse"];
export type DocumentChunk = components["schemas"]["DocumentChunkResponse"];
export type RegulatorySource =
  components["schemas"]["RegulatorySourceResponse"];
export type Requirement = components["schemas"]["RequirementResponse"];
export type ComplianceAssessment =
  components["schemas"]["ComplianceAssessmentResponse"];
export type ComplianceFinding =
  components["schemas"]["ComplianceFindingResponse"] & { evidence_warning?: string | null };
export type RemediationTask = components["schemas"]["RemediationTaskResponse"];
export type AgentMessage = components["schemas"]["AgentMessageResponse"];
export type AgentRun = components["schemas"]["AgentRunResponse"];
export type AuditLog = components["schemas"]["AuditLogResponse"];
export type Organization = components["schemas"]["OrganizationResponse"];
export type GovernanceAssistant =
  components["schemas"]["GovernanceAssistantResponse"];
export type RiskAssessment = components["schemas"]["RiskAssessmentResponse"];
export interface RunMetadata {
  mcp_invocations?: unknown[];
  model_transparency?: {
    provider: string;
    inference_mode: string;
    total_tokens: number;
  };
}
export interface ServerStatus {
  status: string;
  endpoint: string;
  transport: string;
  tools_count: number;
  resources_count: number;
  prompts_count: number;
  rate_limit_per_min: number;
  timeout_seconds: number;
  usage_stats: {
    total_invocations: number;
    success_count: number;
    error_or_denied_count: number;
  };
  connected_clients: string[];
}
export interface Discovery {
  tools: { name: string; description: string }[];
  resources: { uri: string; description: string }[];
  prompts: { name: string }[];
  server_info: { protocol_version: string };
}
export type HistoryList = {
  actor_subject: string;
  client_id: string;
  created_at: string;
  id: string;
  latency_ms: number;
  operation_type: string;
  status: string;
  target_name: string;
}[];
export type KeyList = {
  id: string;
  is_active: boolean;
  name: string;
  key_prefix: string;
  scopes: string[];
}[];
export type ToolOutput = { transport: string; result: unknown };
export type Investigation = ActionList[number] & {
  investigation_code?: string;
};
export type Session = {
  access_token: string;
  user: import("../context/AuthContext").UserSession;
};
