export const DEFAULT_TWIN_WARDS = [
  { id: "ward-01", ward_number: 1, name: "Ward 1 - Uttara North", geographic_zone: "Zone 1 (North)", population: 138000, health_score: 78, service_performance_delta: -1.2, complaint_growth_delta: 3.0, delayed_projects_count: 1, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 60, y: 60 } },
  { id: "ward-02", ward_number: 2, name: "Ward 2 - Mirpur East", geographic_zone: "Zone 2 (North-West)", population: 162000, health_score: 69, service_performance_delta: -13.5, complaint_growth_delta: 29.0, delayed_projects_count: 2, active_signals_count: 2, is_anomaly_ward: true, coordinates: { x: 180, y: 60 } },
  { id: "ward-03", ward_number: 3, name: "Ward 3 - Gulshan & Banani", geographic_zone: "Zone 3 (Central North)", population: 120000, health_score: 82, service_performance_delta: 1.0, complaint_growth_delta: -2.0, delayed_projects_count: 0, active_signals_count: 0, is_anomaly_ward: false, coordinates: { x: 300, y: 60 } },
  { id: "ward-04", ward_number: 4, name: "Ward 4 - Dhanmondi", geographic_zone: "Zone 4 (Central West)", population: 140000, health_score: 80, service_performance_delta: 0.5, complaint_growth_delta: 1.0, delayed_projects_count: 0, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 420, y: 60 } },
  { id: "ward-05", ward_number: 5, name: "Ward 5 - Mohammadpur West", geographic_zone: "Zone 5 (West)", population: 155000, health_score: 68, service_performance_delta: -14.0, complaint_growth_delta: 30.0, delayed_projects_count: 2, active_signals_count: 2, is_anomaly_ward: true, coordinates: { x: 60, y: 170 } },
  { id: "ward-06", ward_number: 6, name: "Ward 6 - Tejgaon Industrial", geographic_zone: "Zone 6 (Central)", population: 115000, health_score: 76, service_performance_delta: -2.0, complaint_growth_delta: 4.0, delayed_projects_count: 1, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 180, y: 170 } },
  { id: "ward-07", ward_number: 7, name: "Ward 7 - Motijheel & Dilkusha", geographic_zone: "Zone 7 (Financial District)", population: 110000, health_score: 79, service_performance_delta: 0.0, complaint_growth_delta: 2.0, delayed_projects_count: 1, active_signals_count: 0, is_anomaly_ward: false, coordinates: { x: 300, y: 170 } },
  { id: "ward-08", ward_number: 8, name: "Ward 8 - Khilgaon & Basabo", geographic_zone: "Zone 8 (East)", population: 148000, health_score: 68, service_performance_delta: -13.8, complaint_growth_delta: 32.0, delayed_projects_count: 2, active_signals_count: 2, is_anomaly_ward: true, coordinates: { x: 420, y: 170 } },
  { id: "ward-09", ward_number: 9, name: "Ward 9 - Old Dhaka Kotwali", geographic_zone: "Zone 9 (South Heritage)", population: 165000, health_score: 72, service_performance_delta: -3.5, complaint_growth_delta: 6.0, delayed_projects_count: 1, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 60, y: 280 } },
  { id: "ward-10", ward_number: 10, name: "Ward 10 - Lalbagh & Hazaribagh", geographic_zone: "Zone 10 (South-West)", population: 150000, health_score: 73, service_performance_delta: -2.8, complaint_growth_delta: 5.0, delayed_projects_count: 1, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 180, y: 280 } },
  { id: "ward-11", ward_number: 11, name: "Ward 11 - Badda & Rampura", geographic_zone: "Zone 11 (North-East)", population: 142000, health_score: 75, service_performance_delta: -1.5, complaint_growth_delta: 3.0, delayed_projects_count: 1, active_signals_count: 1, is_anomaly_ward: false, coordinates: { x: 300, y: 280 } },
  { id: "ward-12", ward_number: 12, name: "Ward 12 - Mirpur South & Kafrul", geographic_zone: "Zone 12 (North-West Central)", population: 158000, health_score: 67, service_performance_delta: -11.0, complaint_growth_delta: 28.0, delayed_projects_count: 2, active_signals_count: 3, is_anomaly_ward: true, coordinates: { x: 420, y: 280 } },
];

export const DEFAULT_GOVERNANCE_SIGNALS = [
  {
    id: "sig-gov-2026-001",
    signal_code: "SIG-GOV-2026-001",
    title: "Waste Collection Service Degradation",
    description:
      "Coordinated cross-data anomaly detected across Wards 2, 5, 8, and 12 showing a 31% surge in citizen waste complaints, an 18% increase in average resolution duration, and a 14% decline in service performance. The anomaly is temporally correlated with the delayed project 'Waste Management Service Improvement' (PRJ-2026-001) and procurement milestone 'Service Deployment' (PROC-2026-041) delayed beyond September 2026.",
    category: "Service Delivery & Operational Governance",
    priority: "High Priority",
    severity: "High",
    risk_score: 74,
    ai_confidence: 87,
    detection_time: "2026-11-18T12:00:00Z",
    affected_wards: ["Ward 2", "Ward 5", "Ward 8", "Ward 12"],
    affected_departments: ["Waste Management Department", "Procurement and Contract Management Department"],
    related_projects: ["Waste Management Service Improvement (PRJ-2026-001)"],
    related_procurements: ["PROC-2026-041 (Service Deployment)"],
    what_changed: {
      complaints_growth: "+31%",
      resolution_time_delta: "+18%",
      service_performance_drop: "-14%",
      cluster_concentration: "78% across Wards 2, 5, 8, 12",
      reporting_window: "Sep 2026 — Nov 2026",
    },
    score_breakdown: {
      severity_score: 28,
      trend_strength: 19,
      affected_population: 14,
      persistence: 8,
      evidence_confidence: 5,
      total_risk_score: 74,
    },
    possible_explanations: [
      "Delayed deployment of 35 heavy compactor vehicles under contract PROC-2026-041 resulting in vehicle availability shortage.",
      "Increased per-capita municipal waste generation during seasonal monsoon season creating secondary transfer capacity bottlenecks.",
      "Localized transit rerouting and infrastructure maintenance along arterial corridors connecting Wards 2, 5, 8, and 12 to Matuail landfill.",
    ],
    alternative_explanations: [
      "Higher citizen adoption of newly launched mobile grievance reporting app inflating submission volume without proportional physical waste increase.",
      "Localized staff transition and roster restructuring at regional secondary transfer stations.",
    ],
    limitations_and_unknowns: [
      "Contractor vehicle fleet telemetry and GPS real-time route logs for Q3 currently pending manual upload and verification.",
      "Sub-ward landfill weight bridge logs operate on 48-hour batch synchronization cycle.",
    ],
    recommended_actions: [
      "Request a formal project milestone status review for Waste Management Service Improvement (PRJ-2026-001).",
      "Verify the Service Deployment procurement milestone with the contractor under contract PROC-2026-041.",
      "Review waste collection service coverage and deployment schedules in the four affected wards (Wards 2, 5, 8, 12).",
      "Examine complaint resolution backlog, shift allocation, and mechanical loader availability.",
      "Validate the causal relationship between project progress milestones and localized service outcomes.",
      "Prepare a follow-up service performance and evidentiary assessment for departmental leadership.",
    ],
    investigation_status: "Ready for Investigation",
  },
  {
    id: "sig-gov-2026-002",
    signal_code: "SIG-GOV-2026-002",
    title: "Secondary Transfer Station Capital Disbursement Variance",
    description:
      "Project PRJ-2026-005 exhibits 75% financial expenditure disbursement against only 39% verified physical civil progress, requiring physical-to-financial variance review.",
    category: "Financial & Budget Governance",
    priority: "High Priority",
    severity: "High",
    risk_score: 62,
    ai_confidence: 84,
    detection_time: "2026-11-15T12:00:00Z",
    affected_wards: ["Ward 2", "Ward 12"],
    affected_departments: ["Public Works Department", "Finance and Budget Department"],
    related_projects: ["Secondary Transfer Station Modernization (PRJ-2026-005)"],
    related_procurements: ["PROC-2026-005"],
    what_changed: {
      financial_progress: "75%",
      physical_progress: "39%",
      variance: "36 pp",
    },
    score_breakdown: {
      severity: 22,
      trend: 16,
      population: 12,
      persistence: 8,
      confidence: 4,
      total_risk_score: 62,
    },
    possible_explanations: ["Equipment advance payment issued prior to site foundation readiness verification."],
    alternative_explanations: ["Advance procurement of long-lead imported hydraulic machinery recorded in accounting ledger."],
    limitations_and_unknowns: ["Vendor equipment delivery warehouse inspection voucher awaiting engineer signoff."],
    recommended_actions: ["Request physical asset verification and inventory audit at regional storage yard."],
    investigation_status: "Ready for Investigation",
  },
  {
    id: "sig-gov-2026-003",
    signal_code: "SIG-GOV-2026-003",
    title: "Monsoon Drainage Siltation & Desiltation Capacity Alert",
    description:
      "Localized stormwater canal excavation delays in Ward 8 and Ward 9 show potential correlation with recurring post-monsoon localized ponding complaints.",
    category: "Infrastructure & Climate Readiness",
    priority: "Medium Priority",
    severity: "Medium",
    risk_score: 48,
    ai_confidence: 79,
    detection_time: "2026-11-12T12:00:00Z",
    affected_wards: ["Ward 8", "Ward 9"],
    affected_departments: ["Drainage and Sewerage Department"],
    related_projects: ["Khilgaon Stormwater Canal Excavation (PRJ-2026-008)"],
    related_procurements: ["PROC-2026-008"],
    what_changed: {
      ponding_reports: "+18%",
      dredging_progress: "48% vs 60% planned",
    },
    score_breakdown: {
      severity: 16,
      trend: 14,
      population: 10,
      persistence: 5,
      confidence: 3,
      total_risk_score: 48,
    },
    possible_explanations: ["High monsoon river tide levels preventing continuous dredging barge positioning."],
    alternative_explanations: ["Silt trap maintenance interval extended by municipal engineering contractor."],
    limitations_and_unknowns: ["Water-level sensor telemetry missing for secondary canal tributary."],
    recommended_actions: ["Deploy auxiliary de-watering mobile pumping unit to Khilgaon low-lying segments."],
    investigation_status: "Ready for Investigation",
  },
];

export const DEFAULT_PUBLIC_PROJECTS = [
  { id: "prj-001", project_code: "PRJ-2026-001", name: "Waste Management Service Improvement", department: "Waste Management Department", department_id: "dept-waste", service_category: "Waste Collection", ward_associations: ["Ward 2", "Ward 5", "Ward 8", "Ward 12"], approved_budget_cr: 50.0, allocated_budget_cr: 50.0, released_amount_cr: 38.0, spent_amount_cr: 32.5, planned_physical_progress: 80.0, actual_physical_progress: 54.0, financial_progress: 65.0, variance_gap: 26.0, start_date: "2025-04-01T00:00:00Z", planned_completion_date: "2026-12-31T00:00:00Z", status: "Delayed", variance_label: "Progress variance — Requires review", evidence_references: ["EVD-PRJ-2026-001-Q3-LOG", "EVD-PROC-2026-041-DELIVERY"] },
  { id: "prj-002", project_code: "PRJ-2026-002", name: "Road Rehabilitation Program", department: "Roads and Transport Department", department_id: "dept-roads", service_category: "Road Maintenance", ward_associations: ["Ward 1", "Ward 3", "Ward 6"], approved_budget_cr: 42.0, allocated_budget_cr: 42.0, released_amount_cr: 30.0, spent_amount_cr: 28.5, planned_physical_progress: 70.0, actual_physical_progress: 66.0, financial_progress: 68.0, variance_gap: 4.0, start_date: "2025-06-01T00:00:00Z", planned_completion_date: "2027-02-28T00:00:00Z", status: "On Schedule", variance_label: "Normal Execution Variance", evidence_references: ["EVD-PRJ-2026-002-SURFACE"] },
  { id: "prj-003", project_code: "PRJ-2026-003", name: "Drainage Improvement Project", department: "Drainage and Sewerage Department", department_id: "dept-drainage", service_category: "Drainage", ward_associations: ["Ward 8", "Ward 9", "Ward 10"], approved_budget_cr: 35.0, allocated_budget_cr: 35.0, released_amount_cr: 22.0, spent_amount_cr: 19.8, planned_physical_progress: 60.0, actual_physical_progress: 52.0, financial_progress: 56.5, variance_gap: 8.0, start_date: "2025-08-01T00:00:00Z", planned_completion_date: "2027-04-30T00:00:00Z", status: "In Progress", variance_label: "Moderate Progress Variance", evidence_references: ["EVD-PRJ-2026-003-DRAIN"] },
  { id: "prj-004", project_code: "PRJ-2026-004", name: "Street Lighting Upgrade", department: "Street Lighting and Electrical Department", department_id: "dept-lighting", service_category: "Street Lighting", ward_associations: ["Ward 4", "Ward 7", "Ward 11"], approved_budget_cr: 15.0, allocated_budget_cr: 15.0, released_amount_cr: 13.5, spent_amount_cr: 12.8, planned_physical_progress: 85.0, actual_physical_progress: 82.0, financial_progress: 85.3, variance_gap: 3.0, start_date: "2025-03-01T00:00:00Z", planned_completion_date: "2026-11-30T00:00:00Z", status: "On Schedule", variance_label: "Normal Execution Variance", evidence_references: ["EVD-PRJ-2026-004-LED"] },
  { id: "prj-005", project_code: "PRJ-2026-005", name: "Secondary Transfer Station Modernization", department: "Public Works Department", department_id: "dept-public-works", service_category: "Waste Collection", ward_associations: ["Ward 2", "Ward 12"], approved_budget_cr: 28.0, allocated_budget_cr: 28.0, released_amount_cr: 21.0, spent_amount_cr: 21.0, planned_physical_progress: 70.0, actual_physical_progress: 39.0, financial_progress: 75.0, variance_gap: 31.0, start_date: "2025-05-15T00:00:00Z", planned_completion_date: "2027-01-15T00:00:00Z", status: "Requires Review", variance_label: "Financial-to-physical progress variance — Needs Review", evidence_references: ["EVD-PRJ-2026-005-AUDIT-DISBURSAL", "EVD-PRJ-2026-005-PHYSICAL-PROGRESS"] },
  { id: "prj-006", project_code: "PRJ-2026-006", name: "Deep Tube Well & Water Treatment Facility", department: "Water Supply Department", department_id: "dept-water", service_category: "Water Service", ward_associations: ["Ward 1", "Ward 2"], approved_budget_cr: 24.0, allocated_budget_cr: 24.0, released_amount_cr: 18.0, spent_amount_cr: 16.5, planned_physical_progress: 65.0, actual_physical_progress: 63.0, financial_progress: 68.7, variance_gap: 2.0, start_date: "2025-07-01T00:00:00Z", planned_completion_date: "2027-03-31T00:00:00Z", status: "On Schedule", variance_label: "Normal", evidence_references: [] },
  { id: "prj-007", project_code: "PRJ-2026-007", name: "Automated Traffic Signaling & Surveillance", department: "Information Technology and Data Governance Department", department_id: "dept-it-data", service_category: "Road Maintenance", ward_associations: ["Ward 3", "Ward 7"], approved_budget_cr: 16.0, allocated_budget_cr: 16.0, released_amount_cr: 12.0, spent_amount_cr: 11.2, planned_physical_progress: 75.0, actual_physical_progress: 71.0, financial_progress: 70.0, variance_gap: 4.0, start_date: "2025-02-01T00:00:00Z", planned_completion_date: "2026-12-15T00:00:00Z", status: "On Schedule", variance_label: "Normal", evidence_references: [] },
  { id: "prj-008", project_code: "PRJ-2026-008", name: "Khilgaon Stormwater Canal Excavation", department: "Drainage and Sewerage Department", department_id: "dept-drainage", service_category: "Drainage", ward_associations: ["Ward 8"], approved_budget_cr: 19.5, allocated_budget_cr: 19.5, released_amount_cr: 14.0, spent_amount_cr: 13.8, planned_physical_progress: 60.0, actual_physical_progress: 48.0, financial_progress: 70.7, variance_gap: 12.0, start_date: "2025-09-01T00:00:00Z", planned_completion_date: "2027-05-31T00:00:00Z", status: "Delayed", variance_label: "Moderate Progress Variance", evidence_references: [] },
  { id: "prj-009", project_code: "PRJ-2026-009", name: "Integrated Citizen Digital Portal & Mobile App", department: "Citizen Services Department", department_id: "dept-citizen-services", service_category: "Other", ward_associations: ["Ward 1", "Ward 2", "Ward 3", "Ward 4"], approved_budget_cr: 8.5, allocated_budget_cr: 8.5, released_amount_cr: 7.0, spent_amount_cr: 6.8, planned_physical_progress: 90.0, actual_physical_progress: 88.0, financial_progress: 80.0, variance_gap: 2.0, start_date: "2025-01-15T00:00:00Z", planned_completion_date: "2026-10-31T00:00:00Z", status: "Completed", variance_label: "Completed on Schedule", evidence_references: [] },
  { id: "prj-010", project_code: "PRJ-2026-010", name: "Mohammadpur Ward 5 Footpath Rehabilitation", department: "Roads and Transport Department", department_id: "dept-roads", service_category: "Road Maintenance", ward_associations: ["Ward 5"], approved_budget_cr: 11.0, allocated_budget_cr: 11.0, released_amount_cr: 8.0, spent_amount_cr: 7.6, planned_physical_progress: 60.0, actual_physical_progress: 50.0, financial_progress: 69.1, variance_gap: 10.0, start_date: "2025-10-01T00:00:00Z", planned_completion_date: "2027-02-28T00:00:00Z", status: "Delayed", variance_label: "Minor Delay", evidence_references: [] },
  { id: "prj-011", project_code: "PRJ-2026-011", name: "Old Dhaka Heritage Zone Sewerage Renewal", department: "Drainage and Sewerage Department", department_id: "dept-drainage", service_category: "Drainage", ward_associations: ["Ward 9", "Ward 10"], approved_budget_cr: 26.0, allocated_budget_cr: 26.0, released_amount_cr: 18.0, spent_amount_cr: 16.5, planned_physical_progress: 55.0, actual_physical_progress: 51.0, financial_progress: 63.4, variance_gap: 4.0, start_date: "2025-06-15T00:00:00Z", planned_completion_date: "2027-08-31T00:00:00Z", status: "In Progress", variance_label: "Normal", evidence_references: [] },
  { id: "prj-012", project_code: "PRJ-2026-012", name: "Smart Water Metering Network Deployment", department: "Water Supply Department", department_id: "dept-water", service_category: "Water Service", ward_associations: ["Ward 3", "Ward 4"], approved_budget_cr: 14.5, allocated_budget_cr: 14.5, released_amount_cr: 11.0, spent_amount_cr: 10.2, planned_physical_progress: 80.0, actual_physical_progress: 78.0, financial_progress: 70.3, variance_gap: 2.0, start_date: "2025-04-01T00:00:00Z", planned_completion_date: "2026-12-31T00:00:00Z", status: "On Schedule", variance_label: "Normal", evidence_references: [] },
  { id: "prj-013", project_code: "PRJ-2026-013", name: "Badda High-Mast Electrical Tower Installation", department: "Street Lighting and Electrical Department", department_id: "dept-lighting", service_category: "Street Lighting", ward_associations: ["Ward 11"], approved_budget_cr: 6.5, allocated_budget_cr: 6.5, released_amount_cr: 5.5, spent_amount_cr: 5.2, planned_physical_progress: 90.0, actual_physical_progress: 89.0, financial_progress: 80.0, variance_gap: 1.0, start_date: "2025-03-01T00:00:00Z", planned_completion_date: "2026-11-15T00:00:00Z", status: "Completed", variance_label: "Completed", evidence_references: [] },
  { id: "prj-014", project_code: "PRJ-2026-014", name: "Mirpur Sector 12 Municipal Community Center", department: "Public Works Department", department_id: "dept-public-works", service_category: "Other", ward_associations: ["Ward 12"], approved_budget_cr: 17.0, allocated_budget_cr: 17.0, released_amount_cr: 12.0, spent_amount_cr: 11.5, planned_physical_progress: 65.0, actual_physical_progress: 45.0, financial_progress: 67.6, variance_gap: 20.0, start_date: "2025-08-01T00:00:00Z", planned_completion_date: "2027-06-30T00:00:00Z", status: "Delayed", variance_label: "Structural Review Pending", evidence_references: [] },
  { id: "prj-015", project_code: "PRJ-2026-015", name: "Municipal Cloud Infrastructure & Disaster Recovery", department: "Information Technology and Data Governance Department", department_id: "dept-it-data", service_category: "Other", ward_associations: ["Ward 1", "Ward 7"], approved_budget_cr: 12.0, allocated_budget_cr: 12.0, released_amount_cr: 10.0, spent_amount_cr: 9.6, planned_physical_progress: 85.0, actual_physical_progress: 84.0, financial_progress: 80.0, variance_gap: 1.0, start_date: "2025-02-01T00:00:00Z", planned_completion_date: "2026-10-31T00:00:00Z", status: "Completed", variance_label: "Completed", evidence_references: [] },
  { id: "prj-016", project_code: "PRJ-2026-016", name: "Bio-Medical Waste Segregation Facility", department: "Waste Management Department", department_id: "dept-waste", service_category: "Waste Collection", ward_associations: ["Ward 6", "Ward 9"], approved_budget_cr: 18.0, allocated_budget_cr: 18.0, released_amount_cr: 12.0, spent_amount_cr: 10.5, planned_physical_progress: 50.0, actual_physical_progress: 46.0, financial_progress: 58.3, variance_gap: 4.0, start_date: "2025-11-01T00:00:00Z", planned_completion_date: "2027-09-30T00:00:00Z", status: "In Progress", variance_label: "Normal", evidence_references: [] },
  { id: "prj-017", project_code: "PRJ-2026-017", name: "Dhanmondi Lake Perimeter Walkway Illumination", department: "Street Lighting and Electrical Department", department_id: "dept-lighting", service_category: "Street Lighting", ward_associations: ["Ward 4"], approved_budget_cr: 4.8, allocated_budget_cr: 4.8, released_amount_cr: 4.2, spent_amount_cr: 4.1, planned_physical_progress: 95.0, actual_physical_progress: 94.0, financial_progress: 85.4, variance_gap: 1.0, start_date: "2025-01-01T00:00:00Z", planned_completion_date: "2026-09-30T00:00:00Z", status: "Completed", variance_label: "Completed", evidence_references: [] },
  { id: "prj-018", project_code: "PRJ-2026-018", name: "Uttara Sector 7 Storm Drainage Pumping Unit", department: "Drainage and Sewerage Department", department_id: "dept-drainage", service_category: "Drainage", ward_associations: ["Ward 1"], approved_budget_cr: 13.5, allocated_budget_cr: 13.5, released_amount_cr: 9.0, spent_amount_cr: 8.4, planned_physical_progress: 70.0, actual_physical_progress: 67.0, financial_progress: 62.2, variance_gap: 3.0, start_date: "2025-05-01T00:00:00Z", planned_completion_date: "2027-01-31T00:00:00Z", status: "On Schedule", variance_label: "Normal", evidence_references: [] },
  { id: "prj-019", project_code: "PRJ-2026-019", name: "Central Asphalt Mixing Plant Modernization", department: "Roads and Transport Department", department_id: "dept-roads", service_category: "Road Maintenance", ward_associations: ["Ward 6"], approved_budget_cr: 21.0, allocated_budget_cr: 21.0, released_amount_cr: 15.0, spent_amount_cr: 14.1, planned_physical_progress: 55.0, actual_physical_progress: 52.0, financial_progress: 67.1, variance_gap: 3.0, start_date: "2025-07-01T00:00:00Z", planned_completion_date: "2027-07-31T00:00:00Z", status: "In Progress", variance_label: "Normal", evidence_references: [] },
  { id: "prj-020", project_code: "PRJ-2026-020", name: "Automated e-Tendering & Contract Integrity System", department: "Procurement and Contract Management Department", department_id: "dept-procurement", service_category: "Other", ward_associations: ["Ward 7"], approved_budget_cr: 7.5, allocated_budget_cr: 7.5, released_amount_cr: 6.5, spent_amount_cr: 6.2, planned_physical_progress: 90.0, actual_physical_progress: 88.0, financial_progress: 82.6, variance_gap: 2.0, start_date: "2025-02-15T00:00:00Z", planned_completion_date: "2026-11-30T00:00:00Z", status: "On Schedule", variance_label: "Normal", evidence_references: [] },
];

export const DEFAULT_PUBLIC_PROCUREMENTS = [
  { id: "proc-041", ref: "PROC-2026-041", title: "Service Deployment", project_id: "prj-001", project_name: "Waste Management Service Improvement", department: "Procurement and Contract Management Department", category: "Goods & Specialized Vehicles", contractor: "Consortium for Urban Environmental Logistics", estimated_amount_cr: 19.0, contract_amount_cr: 18.5, tender_date: "2025-11-10T00:00:00Z", award_date: "2026-02-20T00:00:00Z", start_date: "2026-03-15T00:00:00Z", critical_milestone: "Service Deployment", milestone_planned_date: "2026-09-15T00:00:00Z", milestone_actual_date: null, status: "Delayed beyond September 2026", delay_duration_months: 4, neutral_notes: "Milestone delayed. Requires review. Shipment import clearance and assembly line inspection delayed at Chittagong seaport.", supporting_records: ["BILL-OF-LADING-CGP-8821", "CUSTOMS-CLEARANCE-NOTICE-DCSA", "SUPPLIER-FORCE-MAJEURE-QUERY"] },
  { id: "proc-002", ref: "PROC-2026-002", title: "Bituminous Surface Aggregates Lot 1", project_id: "prj-002", project_name: "Road Rehabilitation Program", department: "Procurement and Contract Management Department", category: "Works", contractor: "National Highway Construction Ltd", estimated_amount_cr: 15.0, contract_amount_cr: 14.8, tender_date: "2025-04-01T00:00:00Z", award_date: "2025-05-20T00:00:00Z", start_date: "2025-06-01T00:00:00Z", critical_milestone: "Subgrade Compaction", milestone_planned_date: "2026-05-30T00:00:00Z", milestone_actual_date: "2026-06-05T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Milestone achieved within contractual grace margin.", supporting_records: [] },
  { id: "proc-003", ref: "PROC-2026-003", title: "Pre-cast Reinforced Concrete Box Culverts", project_id: "prj-003", project_name: "Drainage Improvement Project", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Bengal Precast Concrete Engineering", estimated_amount_cr: 12.5, contract_amount_cr: 12.2, tender_date: "2025-07-10T00:00:00Z", award_date: "2025-08-25T00:00:00Z", start_date: "2025-09-10T00:00:00Z", critical_milestone: "Culvert Placement Segment 3", milestone_planned_date: "2026-07-15T00:00:00Z", milestone_actual_date: "2026-07-20T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Civil delivery confirmed.", supporting_records: [] },
  { id: "proc-004", ref: "PROC-2026-004", title: "Smart LED Luminaires with LoRaWAN Controllers", project_id: "prj-004", project_name: "Street Lighting Upgrade", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Green Energy Solutions BD", estimated_amount_cr: 8.0, contract_amount_cr: 7.8, tender_date: "2025-02-01T00:00:00Z", award_date: "2025-03-05T00:00:00Z", start_date: "2025-03-20T00:00:00Z", critical_milestone: "Batch 2 Luminaire Mounting", milestone_planned_date: "2026-08-30T00:00:00Z", milestone_actual_date: "2026-08-28T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "On schedule.", supporting_records: [] },
  { id: "proc-005", ref: "PROC-2026-005", title: "Secondary Transfer Station Hydraulic Compactors", project_id: "prj-005", project_name: "Secondary Transfer Station Modernization", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Padma Heavy Machinery Syndicate", estimated_amount_cr: 14.0, contract_amount_cr: 13.9, tender_date: "2025-04-15T00:00:00Z", award_date: "2025-06-01T00:00:00Z", start_date: "2026-06-20T00:00:00Z", critical_milestone: "Hydraulic Testing at Station 2", milestone_planned_date: "2026-08-15T00:00:00Z", milestone_actual_date: null, status: "Delayed beyond August 2026", delay_duration_months: 3, neutral_notes: "Milestone delayed. Electrical substation transformer tie-in pending.", supporting_records: ["TRANSFORMER-GRID-NOTICE"] },
  { id: "proc-006", ref: "PROC-2026-006", title: "Submersible High-Capacity Water Extraction Pumps", project_id: "prj-006", project_name: "Deep Tube Well & Water Treatment Facility", department: "Procurement and Contract Management Department", category: "Goods", contractor: "AquaTech Engineering Works", estimated_amount_cr: 9.5, contract_amount_cr: 9.2, tender_date: "2025-06-01T00:00:00Z", award_date: "2025-07-10T00:00:00Z", start_date: "2025-08-01T00:00:00Z", critical_milestone: "Pump Commissioning", milestone_planned_date: "2026-06-30T00:00:00Z", milestone_actual_date: "2026-07-12T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Commissioned.", supporting_records: [] },
  { id: "proc-007", ref: "PROC-2026-007", title: "Traffic Camera Edge Compute Nodes", project_id: "prj-007", project_name: "Automated Traffic Signaling & Surveillance", department: "Procurement and Contract Management Department", category: "Goods", contractor: "CyberVision Bangladesh Ltd", estimated_amount_cr: 6.8, contract_amount_cr: 6.5, tender_date: "2025-01-15T00:00:00Z", award_date: "2025-02-20T00:00:00Z", start_date: "2025-03-10T00:00:00Z", critical_milestone: "Phase 1 Edge Calibration", milestone_planned_date: "2026-05-15T00:00:00Z", milestone_actual_date: "2026-05-14T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Fully functional.", supporting_records: [] },
  { id: "proc-008", ref: "PROC-2026-008", title: "Khilgaon Canal Sheet Piling & Dredging", project_id: "prj-008", project_name: "Khilgaon Stormwater Canal Excavation", department: "Procurement and Contract Management Department", category: "Works", contractor: "Eastern Waterway Developers", estimated_amount_cr: 11.0, contract_amount_cr: 10.8, tender_date: "2025-08-01T00:00:00Z", award_date: "2025-09-15T00:00:00Z", start_date: "2025-10-01T00:00:00Z", critical_milestone: "Sheet Piling Embankment", milestone_planned_date: "2026-06-01T00:00:00Z", milestone_actual_date: null, status: "Delayed beyond June 2026", delay_duration_months: 5, neutral_notes: "Milestone delayed. Heavy monsoon water levels impeded dredging access.", supporting_records: ["MONSOON-HIGH-WATER-ADVISORY"] },
  { id: "proc-009", ref: "PROC-2026-009", title: "Citizen Experience UX/UI Application Development", project_id: "prj-009", project_name: "Integrated Citizen Digital Portal & Mobile App", department: "Procurement and Contract Management Department", category: "Consulting Services", contractor: "Apex Software Systems", estimated_amount_cr: 3.8, contract_amount_cr: 3.6, tender_date: "2025-01-10T00:00:00Z", award_date: "2025-02-01T00:00:00Z", start_date: "2025-02-15T00:00:00Z", critical_milestone: "Production Deployment v1.0", milestone_planned_date: "2026-08-15T00:00:00Z", milestone_actual_date: "2026-08-10T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Completed.", supporting_records: [] },
  { id: "proc-010", ref: "PROC-2026-010", title: "Interlocking Tactile Concrete Pavers Lot 4", project_id: "prj-010", project_name: "Mohammadpur Ward 5 Footpath Rehabilitation", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Modern Pavement Tech", estimated_amount_cr: 5.2, contract_amount_cr: 5.0, tender_date: "2025-09-01T00:00:00Z", award_date: "2025-10-05T00:00:00Z", start_date: "2025-10-25T00:00:00Z", critical_milestone: "Tile Laying Section B", milestone_planned_date: "2026-07-30T00:00:00Z", milestone_actual_date: "2026-08-15T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Completed.", supporting_records: [] },
  { id: "proc-011", ref: "PROC-2026-011", title: "Trenchless Sewer Relining Equipment & Liners", project_id: "prj-011", project_name: "Old Dhaka Heritage Zone Sewerage Renewal", department: "Procurement and Contract Management Department", category: "Works", contractor: "Sino-Bangla Underground Utility JV", estimated_amount_cr: 13.5, contract_amount_cr: 13.1, tender_date: "2025-05-20T00:00:00Z", award_date: "2025-06-30T00:00:00Z", start_date: "2025-07-20T00:00:00Z", critical_milestone: "Relining Reach 4", milestone_planned_date: "2026-09-30T00:00:00Z", milestone_actual_date: null, status: "In Progress", delay_duration_months: 1, neutral_notes: "Under execution.", supporting_records: [] },
  { id: "proc-012", ref: "PROC-2026-012", title: "Ultrasonic Flow Meters for Bulk Mains", project_id: "prj-012", project_name: "Smart Water Metering Network Deployment", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Precision Metering Tech", estimated_amount_cr: 6.5, contract_amount_cr: 6.3, tender_date: "2025-03-01T00:00:00Z", award_date: "2025-04-10T00:00:00Z", start_date: "2025-04-25T00:00:00Z", critical_milestone: "Calibration Sign-off", milestone_planned_date: "2026-08-31T00:00:00Z", milestone_actual_date: "2026-08-25T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Completed.", supporting_records: [] },
  { id: "proc-013", ref: "PROC-2026-013", title: "Galvanized Octagonal Light Poles 12M", project_id: "prj-013", project_name: "Badda High-Mast Electrical Tower Installation", department: "Procurement and Contract Management Department", category: "Goods", contractor: "SteelFab Heavy Engineering", estimated_amount_cr: 3.2, contract_amount_cr: 3.1, tender_date: "2025-02-01T00:00:00Z", award_date: "2025-03-01T00:00:00Z", start_date: "2025-03-15T00:00:00Z", critical_milestone: "Delivery of 400 Poles", milestone_planned_date: "2026-06-15T00:00:00Z", milestone_actual_date: "2026-06-12T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Completed.", supporting_records: [] },
  { id: "proc-014", ref: "PROC-2026-014", title: "Community Center Pre-Engineered Steel Superstructure", project_id: "prj-014", project_name: "Mirpur Sector 12 Municipal Community Center", department: "Procurement and Contract Management Department", category: "Works", contractor: "Bengal Pre-Engineered Buildings", estimated_amount_cr: 8.0, contract_amount_cr: 7.8, tender_date: "2025-07-01T00:00:00Z", award_date: "2025-08-15T00:00:00Z", start_date: "2025-09-01T00:00:00Z", critical_milestone: "Rafter Erection", milestone_planned_date: "2026-05-30T00:00:00Z", milestone_actual_date: null, status: "Delayed beyond May 2026", delay_duration_months: 6, neutral_notes: "Milestone delayed. Structural foundation redesign required.", supporting_records: ["GEOTECH-SOIL-RETEST-REPORT"] },
  { id: "proc-015", ref: "PROC-2026-015", title: "Hyperconverged Storage Server Arrays", project_id: "prj-015", project_name: "Municipal Cloud Infrastructure & Disaster Recovery", department: "Procurement and Contract Management Department", category: "Goods", contractor: "Smart Data Tech BD", estimated_amount_cr: 5.5, contract_amount_cr: 5.4, tender_date: "2025-01-20T00:00:00Z", award_date: "2025-02-25T00:00:00Z", start_date: "2025-03-10T00:00:00Z", critical_milestone: "Rack Mounting & SAN Configuration", milestone_planned_date: "2026-07-31T00:00:00Z", milestone_actual_date: "2026-07-28T00:00:00Z", status: "Completed", delay_duration_months: 0, neutral_notes: "Operational.", supporting_records: [] },
];

export const DEFAULT_BUDGET_DATA = {
  summary: {
    total_approved_cr: 335.0,
    total_released_cr: 261.3,
    total_spent_cr: 253.0,
    utilization_pct: 75.5,
    fiscal_year: "FY2025-2026",
  },
  hero_variance_case: {
    project_name: "Secondary Transfer Station Modernization",
    project_id: "prj-005",
    fiscal_year: "FY2025-2026",
    approved_cr: 28.0,
    released_cr: 21.0,
    spent_cr: 21.0,
    financial_progress_pct: 75.0,
    physical_progress_pct: 39.0,
    variance_pp: 36.0,
    variance_label: "Financial-to-physical progress variance — Needs Review",
    neutral_explanation:
      "Financial-to-physical progress variance — Needs Review. Expended 75% of budget against 39% physical progress. Known facts: Advance payment for specialized equipment confirmed in ledger. Unverified: Physical site delivery and installation verification vouchers pending review.",
  },
  department_allocations: [
    { id: "bdg-waste", department: "Waste Management Department", approved_cr: 68.0, released_cr: 53.0, spent_cr: 52.4, remaining_cr: 15.6, financial_progress_pct: 77.1, physical_progress_pct: 72.5, variance_pct: 4.6, variance_label: "Normal Departmental Execution" },
    { id: "bdg-roads", department: "Roads and Transport Department", approved_cr: 55.0, released_cr: 42.9, spent_cr: 41.2, remaining_cr: 13.8, financial_progress_pct: 74.9, physical_progress_pct: 70.4, variance_pct: 4.5, variance_label: "Normal Departmental Execution" },
    { id: "bdg-public-works", department: "Public Works Department", approved_cr: 45.0, released_cr: 35.1, spent_cr: 34.0, remaining_cr: 11.0, financial_progress_pct: 75.6, physical_progress_pct: 71.1, variance_pct: 4.5, variance_label: "Normal Departmental Execution" },
    { id: "bdg-water", department: "Water Supply Department", approved_cr: 42.0, released_cr: 32.8, spent_cr: 31.8, remaining_cr: 10.2, financial_progress_pct: 75.7, physical_progress_pct: 71.2, variance_pct: 4.5, variance_label: "Normal Departmental Execution" },
    { id: "bdg-drainage", department: "Drainage and Sewerage Department", approved_cr: 38.0, released_cr: 29.6, spent_cr: 26.5, remaining_cr: 11.5, financial_progress_pct: 69.7, physical_progress_pct: 65.5, variance_pct: 4.2, variance_label: "Normal Departmental Execution" },
    { id: "bdg-procurement", department: "Procurement and Contract Management Department", approved_cr: 22.0, released_cr: 17.2, spent_cr: 16.8, remaining_cr: 5.2, financial_progress_pct: 76.4, physical_progress_pct: 71.8, variance_pct: 4.6, variance_label: "Normal Departmental Execution" },
    { id: "bdg-it-data", department: "Information Technology and Data Governance Department", approved_cr: 20.0, released_cr: 15.6, spent_cr: 15.6, remaining_cr: 4.4, financial_progress_pct: 78.0, physical_progress_pct: 73.3, variance_pct: 4.7, variance_label: "Normal Departmental Execution" },
    { id: "bdg-lighting", department: "Street Lighting and Electrical Department", approved_cr: 18.0, released_cr: 14.0, spent_cr: 14.1, remaining_cr: 3.9, financial_progress_pct: 78.3, physical_progress_pct: 73.6, variance_pct: 4.7, variance_label: "Normal Departmental Execution" },
    { id: "bdg-citizen-services", department: "Citizen Services Department", approved_cr: 15.0, released_cr: 11.7, spent_cr: 11.2, remaining_cr: 3.8, financial_progress_pct: 74.7, physical_progress_pct: 70.2, variance_pct: 4.5, variance_label: "Normal Departmental Execution" },
    { id: "bdg-finance", department: "Finance and Budget Department", approved_cr: 12.0, released_cr: 9.4, spent_cr: 9.4, remaining_cr: 2.6, financial_progress_pct: 78.3, physical_progress_pct: 73.6, variance_pct: 4.7, variance_label: "Normal Departmental Execution" },
  ],
};

export const DEFAULT_GOVERNANCE_INVESTIGATIONS = [
  {
    id: "inv-2026-001",
    code: "INV-2026-001",
    title: "Operational Inspection: Waste Collection Degradation in Wards 2, 5, 8 & 12",
    signal_id: "sig-gov-2026-001",
    signal_code: "SIG-GOV-2026-001",
    department: "Waste Management Department & Procurement Directorate",
    wards: ["Ward 2", "Ward 5", "Ward 8", "Ward 12"],
    priority: "High Priority",
    status: "Under Review",
    assigned_to: "Md. Tanvir Hossain",
    assigned_role: "Super Administrator & Chief Governance Inspector",
    due_date: "2026-12-04T12:00:00Z",
    completion_criteria:
      "1. Audit physical deployment schedule of 35 compactor trucks under PROC-2026-041.\n2. Conduct on-site spot inspection across Ward 2, 5, 8, and 12 secondary transfer stations.\n3. Verify root cause of 18% complaint resolution SLA extension.\n4. Submit evidentiary remediation briefing to Municipal Executive Board.",
    evidence_records: [
      { id: "EVD-CMP-CLUSTER-620", type: "Citizen Complaints", desc: "620 Verified complaints dataset with 78% four-ward concentration." },
      { id: "EVD-PRJ-001-PROGRESS", type: "Project Record", desc: "PRJ-2026-001 54% actual physical progress verification document." },
      { id: "EVD-PROC-041-MILESTONE", type: "Procurement Contract", desc: "PROC-2026-041 contract notice citing Service Deployment delay beyond Sep 2026." },
      { id: "EVD-W12-SNAPSHOT", type: "Ward Snapshot", desc: "Ward 12 Governance Health 67 index report and service metrics." },
    ],
    checklist: [
      { id: "chk-1", label: "Review supplier customs clearance logs with Chittagong Port Authority", completed: true, verified_by: "Md. Tanvir Hossain" },
      { id: "chk-2", label: "Conduct Ward 12 field visit with Local Councillor & Chief Waste Engineer", completed: true, verified_by: "Fatin Sharhad" },
      { id: "chk-3", label: "Assess temporary night-shift deployment of backup fleet from Zone 1", completed: false, verified_by: null },
      { id: "chk-4", label: "Submit preliminary corrective action notice to procurement contractor", completed: false, verified_by: null },
      { id: "chk-5", label: "Prepare formal executive brief for Municipal Commissioner", completed: false, verified_by: null },
    ],
    proposed_actions: DEFAULT_GOVERNANCE_SIGNALS[0].recommended_actions,
    comments: [
      {
        author: "Md. Tanvir Hossain",
        role: "Super Administrator",
        timestamp: "2026-11-19T08:00:00Z",
        text: "Investigation initiated based on AI cross-correlation signal SIG-GOV-2026-001. All 4 ward records linked.",
      },
      {
        author: "Fatin Sharhad",
        role: "Compliance Officer",
        timestamp: "2026-11-19T18:00:00Z",
        text: "Preliminary port customs documentation reviewed. 14 compactor chassis cleared; remaining 21 awaiting customs inspection.",
      },
    ],
    approval_history: [
      {
        step: "Investigation Initiation",
        approved_by: "Md. Tanvir Hossain",
        status: "Approved",
        timestamp: "2026-11-19T07:00:00Z",
      },
    ],
  },
];

export function getFallbackWardSnapshot(wardId: string) {
  const ward = DEFAULT_TWIN_WARDS.find((w) => w.id === wardId || String(w.ward_number) === wardId) || DEFAULT_TWIN_WARDS[11];
  const wardLabel = `Ward ${ward.ward_number}`;
  const projects = DEFAULT_PUBLIC_PROJECTS.filter((p) => p.ward_associations.includes(wardLabel));
  const signals = DEFAULT_GOVERNANCE_SIGNALS.filter((s) => s.affected_wards.includes(wardLabel));

  return {
    ward,
    projects,
    signals,
  };
}

export function getFallbackProjectDetail(prj: any) {
  const milestones =
    prj.project_code === "PRJ-2026-001"
      ? [
          { id: "ms-1", title: "Baseline Ward Route Optimization & Logistics Survey", target_date: "2025-07-31T00:00:00Z", actual_date: "2025-08-10T00:00:00Z", status: "Completed", delay_days: 10 },
          { id: "ms-2", title: "Secondary Waste Transfer Station Civil Foundation", target_date: "2025-12-15T00:00:00Z", actual_date: "2026-01-05T00:00:00Z", status: "Completed", delay_days: 21 },
          { id: "ms-3", title: "Procurement Contract Award (PROC-2026-041)", target_date: "2026-03-01T00:00:00Z", actual_date: "2026-03-12T00:00:00Z", status: "Completed", delay_days: 11 },
          { id: "ms-4", title: "Service Deployment of 35 Heavy Compactor Trucks", target_date: "2026-09-15T00:00:00Z", actual_date: null, status: "Delayed", delay_days: 66 },
          { id: "ms-5", title: "Full Automated Fleet Telemetry & Central Dispatch", target_date: "2026-12-31T00:00:00Z", actual_date: null, status: "Pending", delay_days: 0 },
        ]
      : [
          { id: `${prj.id}-ms-1`, title: "Technical Design & Tender Clearance", target_date: "2025-09-30T00:00:00Z", actual_date: "2025-10-05T00:00:00Z", status: "Completed", delay_days: 5 },
          {
            id: `${prj.id}-ms-2`,
            title: `Primary Physical Delivery (${prj.actual_physical_progress}% Completed)`,
            target_date: prj.planned_completion_date,
            actual_date: null,
            status: prj.status === "Delayed" || prj.status === "Requires Review" ? "Delayed" : "In Progress",
            delay_days: prj.status === "Delayed" || prj.status === "Requires Review" ? 30 : 0,
          },
        ];

  const procurements = DEFAULT_PUBLIC_PROCUREMENTS.filter((pr) => pr.project_id === prj.id).map((pr) => ({
    ...pr,
    notes: pr.neutral_notes,
  }));

  return {
    project: prj,
    milestones,
    procurements,
    budgets: [],
  };
}

const SAMPLE_COMPLAINTS_TEMPLATE = [
  { service: "Waste Collection", count: 620, wardIds: ["ward-02", "ward-05", "ward-08", "ward-12"], descriptions: [
    "Overflowing secondary waste transfer container on secondary arterial road, persistent 48h uncollected accumulation.",
    "Compactor truck collection skipped scheduled morning window for third consecutive day.",
    "Accumulated municipal solid waste obstructing roadside pedestrian walkway and storm drain grating.",
    "Open container spillage along main market corridor awaiting mechanical loader deployment.",
  ]},
  { service: "Road Condition", count: 380, wardIds: ["ward-01", "ward-03", "ward-05", "ward-06", "ward-10"], descriptions: [
    "Severe pothole cluster damaging vehicular suspension on secondary avenue.",
    "Asphalt subsidence following utility line trench excavation.",
    "Waterlogged bitumen surface cracking near intersection.",
  ]},
  { service: "Water Service", count: 290, wardIds: ["ward-02", "ward-04", "ward-07", "ward-11"], descriptions: [
    "Low municipal line pressure during peak morning household hours.",
    "Turbid water supply requiring distribution pipe flushing.",
    "Supply pipeline leakage near residential boundary line.",
  ]},
  { service: "Street Lighting", count: 140, wardIds: ["ward-01", "ward-04", "ward-09", "ward-11"], descriptions: [
    "Street light pole lamp fixture unlit for multiple nights.",
    "Flickering LED luminaire causing reduced visibility at pedestrian crossing.",
    "Cable connection fault tripping circuit breaker after rainfall.",
  ]},
  { service: "Other", count: 70, wardIds: ["ward-08", "ward-09", "ward-10", "ward-12"], descriptions: [
    "Stormwater drainage conduit clogged with sediment and plastic siltation.",
    "Broken manhole concrete cover posing pedestrian risk near market.",
    "Stagnant water ponding in alleyway following monsoon rainfall.",
  ]},
];

const WARDS_BY_ID = Object.fromEntries(DEFAULT_TWIN_WARDS.map((w) => [w.id, w.name]));

const GENERATED_FALLBACK_COMPLAINTS = (() => {
  const items: any[] = [];
  let seq = 1;
  const statuses = ["Resolved", "Resolved", "In Progress", "Open"];
  for (const tpl of SAMPLE_COMPLAINTS_TEMPLATE) {
    // Keep 30 representative records per category (~150 total) while preserving exact category totals (1,500)
    const sampleSize = Math.min(45, tpl.count);
    for (let i = 0; i < sampleSize; i++) {
      const wardId = tpl.wardIds[i % tpl.wardIds.length];
      const status = statuses[i % statuses.length];
      const day = String(20 - (i % 19)).padStart(2, "0");
      const month = i % 3 === 0 ? "11" : i % 3 === 1 ? "10" : "09";
      const priority =
        tpl.service === "Waste Collection"
          ? i % 2 === 0
            ? "Critical"
            : "High"
          : tpl.service === "Road Condition"
          ? i % 3 === 0
            ? "High"
            : "Medium"
          : tpl.service === "Street Lighting"
          ? "Low"
          : "Medium";
      items.push({
        id: `cmp-fallback-${seq}`,
        ref: `CMP-2026-${String(seq).padStart(4, "0")}`,
        ward: WARDS_BY_ID[wardId] || "Ward 12 - Mirpur South & Kafrul",
        ward_id: wardId,
        service: tpl.service,
        submission_date: `2026-${month}-${day}T10:30:00Z`,
        duration_days: status === "Resolved" ? (tpl.service === "Waste Collection" ? 4 + (i % 4) : 2 + (i % 4)) : null,
        priority,
        status,
        description: tpl.descriptions[i % tpl.descriptions.length],
      });
      seq++;
    }
  }
  return items;
})();

export function getFallbackCitizenInsights(
  category: string = "ALL",
  status: string = "ALL",
  page: number = 1,
  limit: number = 15
) {
  const filtered = GENERATED_FALLBACK_COMPLAINTS.filter((c) => {
    const matchCat = category === "ALL" || c.service === category;
    const matchStatus = status === "ALL" || c.status === status;
    return matchCat && matchStatus;
  });

  const categoryTotals: Record<string, number> = {
    "Waste Collection": 620,
    "Road Condition": 380,
    "Water Service": 290,
    "Street Lighting": 140,
    Other: 70,
  };

  let filteredTotal = 1500;
  if (category !== "ALL" && status === "ALL") {
    filteredTotal = categoryTotals[category] ?? filtered.length;
  } else if (category !== "ALL" || status !== "ALL") {
    const ratio = filtered.length / GENERATED_FALLBACK_COMPLAINTS.length;
    filteredTotal = Math.max(filtered.length, Math.round(1500 * ratio));
  }

  const startIdx = ((page - 1) * limit) % Math.max(1, filtered.length);
  const pageItems = [];
  for (let i = 0; i < Math.min(limit, filtered.length); i++) {
    pageItems.push(filtered[(startIdx + i) % filtered.length]);
  }

  return {
    total_complaints: 1500,
    filtered_total: filteredTotal,
    page,
    limit,
    categories_distribution: categoryTotals,
    monthly_trends: [
      { month: "Jun 2026", waste: 85, road: 60, water: 45, lighting: 20, other: 10 },
      { month: "Jul 2026", waste: 92, road: 65, water: 48, lighting: 22, other: 11 },
      { month: "Aug 2026", waste: 98, road: 62, water: 50, lighting: 24, other: 12 },
      { month: "Sep 2026", waste: 110, road: 64, water: 49, lighting: 25, other: 12 },
      { month: "Oct 2026", waste: 115, road: 65, water: 48, lighting: 24, other: 13 },
      { month: "Nov 2026", waste: 120, road: 64, water: 50, lighting: 25, other: 12 },
    ],
    cluster_intelligence: {
      cluster_name: "Waste Collection Service Degradation Cluster",
      affected_wards: ["Ward 2", "Ward 5", "Ward 8", "Ward 12"],
      total_waste_complaints: 620,
      cluster_waste_complaints: 484,
      concentration_percentage: 78.1,
      complaint_growth: "+31%",
      resolution_duration_change: "+18% (average 4.2 days vs 3.2 days baseline)",
      service_performance_drop: "-14% degradation",
      primary_department: "Waste Management Department",
      reporting_period: "Sep 2026 — Nov 2026",
    },
    complaints: pageItems,
  };
}
