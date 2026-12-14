from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from app.models.all_models import (
    KGNode,
    KGEdge,
    RegulatorySource,
    Requirement,
    Document,
    ComplianceFinding,
    Evidence,
    RiskAssessment,
    RemediationTask,
    Organization,
    JurisdictionConflict,
)


class JusticeKnowledgeGraphService:
    """
    Provenance-preserving Justice Knowledge Graph service built over relational tables.
    Models: Regulation -> Provision -> Obligation -> Policy -> Evidence -> Finding -> Risk -> Remediation
    Distinguishes 'verified' structural/evidence links from 'ai_inferred' relationships.
    """

    @classmethod
    def _upsert_node(
        cls,
        db: Session,
        node_id: str,
        organization_id: Optional[str],
        node_type: str,
        label: str,
        provenance: str = "verified",
        jurisdiction: Optional[str] = None,
        authority_tier: Optional[str] = None,
        source_ref: Optional[str] = None,
        label_bn: Optional[str] = None,
        metadata_json: Optional[Dict[str, Any]] = None,
    ) -> KGNode:
        existing = db.query(KGNode).filter(KGNode.id == node_id).first()
        if existing:
            existing.label = label
            existing.provenance = provenance
            if jurisdiction:
                existing.jurisdiction = jurisdiction
            if authority_tier:
                existing.authority_tier = authority_tier
            if label_bn:
                existing.label_bn = label_bn
            if metadata_json:
                existing.metadata_json = metadata_json
            return existing

        node = KGNode(
            id=node_id,
            organization_id=organization_id,
            node_type=node_type,
            label=label[:250],
            label_bn=label_bn[:250] if label_bn else None,
            jurisdiction=jurisdiction,
            authority_tier=authority_tier,
            provenance=provenance,
            source_ref=source_ref,
            metadata_json=metadata_json or {},
        )
        db.add(node)
        return node

    @classmethod
    def _upsert_edge(
        cls,
        db: Session,
        edge_id: str,
        organization_id: Optional[str],
        source_node_id: str,
        target_node_id: str,
        relation_type: str,
        provenance: str = "verified",
        confidence: float = 1.0,
        evidence_ref: Optional[str] = None,
        metadata_json: Optional[Dict[str, Any]] = None,
    ) -> KGEdge:
        existing = db.query(KGEdge).filter(KGEdge.id == edge_id).first()
        if existing:
            existing.provenance = provenance
            existing.confidence = confidence
            existing.evidence_ref = evidence_ref
            return existing

        edge = KGEdge(
            id=edge_id,
            organization_id=organization_id,
            source_node_id=source_node_id,
            target_node_id=target_node_id,
            relation_type=relation_type,
            provenance=provenance,
            confidence=confidence,
            evidence_ref=evidence_ref,
            metadata_json=metadata_json or {},
        )
        db.add(edge)
        return edge

    @classmethod
    def sync_organization_graph(cls, db: Session, org_id: str) -> Dict[str, Any]:
        """
        Synchronizes the provenance-preserving Justice Knowledge Graph from persisted
        regulations, provisions, internal policies, findings, evidence, risks, and remediations.
        """
        org = db.query(Organization).filter(Organization.id == org_id).first()
        if org:
            cls._upsert_node(
                db,
                node_id=f"org:{org.id}",
                organization_id=org.id,
                node_type="Organization",
                label=org.name,
                jurisdiction=org.jurisdiction,
                provenance="verified",
                source_ref=org.slug,
            )

        # 1. Regulatory Sources -> Provisions/Obligations
        sources = db.query(RegulatorySource).all()
        for src in sources:
            src_node_id = f"reg:{src.id}"
            cls._upsert_node(
                db,
                node_id=src_node_id,
                organization_id=org_id,
                node_type="Regulation",
                label=f"{src.code}: {src.title}",
                jurisdiction=src.jurisdiction,
                authority_tier=src.source_authority_tier or "regulation",
                provenance="verified",
                source_ref=src.official_url or src.code,
                metadata_json={"effective_date": src.effective_date, "issuing_authority": src.issuing_authority},
            )
            for req in src.requirements:
                req_node_id = f"req:{req.id}"
                cls._upsert_node(
                    db,
                    node_id=req_node_id,
                    organization_id=org_id,
                    node_type="Obligation",
                    label=f"{req.req_code}: {req.title}",
                    label_bn=req.title_bn,
                    jurisdiction=req.jurisdiction or src.jurisdiction,
                    authority_tier=src.source_authority_tier or "regulation",
                    provenance="verified",
                    source_ref=req.section_ref or req.req_code,
                    metadata_json={"domain": req.domain, "severity": req.severity},
                )
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:{src_node_id}->{req_node_id}",
                    organization_id=org_id,
                    source_node_id=src_node_id,
                    target_node_id=req_node_id,
                    relation_type="IMPOSES_OBLIGATION",
                    provenance="verified",
                    confidence=1.0,
                    evidence_ref=src.code,
                )

        # 2. Cross-Jurisdiction Conflicts
        conflicts = db.query(JurisdictionConflict).all()
        for cf in conflicts:
            req_a = db.query(Requirement).filter(Requirement.req_code == cf.req_code_a).first()
            req_b = db.query(Requirement).filter(Requirement.req_code == cf.req_code_b).first()
            if req_a and req_b:
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:conflict:{cf.conflict_code}",
                    organization_id=org_id,
                    source_node_id=f"req:{req_a.id}",
                    target_node_id=f"req:{req_b.id}",
                    relation_type="CONFLICTS_WITH",
                    provenance="verified",
                    confidence=1.0,
                    evidence_ref=cf.conflict_code,
                    metadata_json={"summary": cf.conflict_summary, "requires_human_counsel": cf.requires_human_counsel},
                )

        # 3. Organization Policies
        docs = db.query(Document).filter(Document.organization_id == org_id).all()
        for doc in docs:
            doc_node_id = f"doc:{doc.id}"
            cls._upsert_node(
                db,
                node_id=doc_node_id,
                organization_id=org_id,
                node_type="Policy",
                label=doc.title,
                jurisdiction=doc.jurisdiction,
                authority_tier=doc.source_authority_tier or "internal_policy",
                provenance="verified",
                source_ref=doc.file_name,
            )
            if org:
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:org:{org.id}->{doc_node_id}",
                    organization_id=org_id,
                    source_node_id=f"org:{org.id}",
                    target_node_id=doc_node_id,
                    relation_type="GOVERNS_WITH_POLICY",
                    provenance="verified",
                    confidence=1.0,
                )

        # 4. Findings -> Evidence -> Risks -> Remediations
        findings = db.query(ComplianceFinding).filter(ComplianceFinding.organization_id == org_id).all()
        for f in findings:
            f_node_id = f"find:{f.id}"
            f_prov = "verified" if f.human_review_status == "Approved" else "ai_inferred"
            cls._upsert_node(
                db,
                node_id=f_node_id,
                organization_id=org_id,
                node_type="Finding",
                label=f"{f.status} ({f.impact})",
                provenance=f_prov,
                source_ref=f.verification_status,
                metadata_json={"human_review_status": f.human_review_status, "confidence": f.confidence},
            )
            if f.requirement_id:
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:req:{f.requirement_id}->{f_node_id}",
                    organization_id=org_id,
                    source_node_id=f"req:{f.requirement_id}",
                    target_node_id=f_node_id,
                    relation_type="EVALUATED_BY_FINDING",
                    provenance=f_prov,
                    confidence=float(f.confidence or 0.8),
                )

            for ev in f.evidence_items:
                ev_node_id = f"ev:{ev.id}"
                cls._upsert_node(
                    db,
                    node_id=ev_node_id,
                    organization_id=org_id,
                    node_type="Evidence",
                    label=f"{ev.document_name} (p.{ev.page_number})",
                    provenance="verified" if ev.verification_passed else "ai_inferred",
                    source_ref=ev.section_title,
                    metadata_json={"excerpt": ev.excerpt[:200]},
                )
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:{f_node_id}->{ev_node_id}",
                    organization_id=org_id,
                    source_node_id=f_node_id,
                    target_node_id=ev_node_id,
                    relation_type="SUPPORTED_BY_EVIDENCE",
                    provenance="verified" if ev.verification_passed else "ai_inferred",
                    confidence=float(ev.confidence_score or 0.9),
                    evidence_ref=f"Page {ev.page_number}",
                )
                if ev.document_id:
                    cls._upsert_edge(
                        db,
                        edge_id=f"edge:doc:{ev.document_id}->{ev_node_id}",
                        organization_id=org_id,
                        source_node_id=f"doc:{ev.document_id}",
                        target_node_id=ev_node_id,
                        relation_type="CONTAINS_EVIDENCE",
                        provenance="verified",
                        confidence=1.0,
                    )

            if f.risk:
                r = f.risk
                r_node_id = f"risk:{r.id}"
                cls._upsert_node(
                    db,
                    node_id=r_node_id,
                    organization_id=org_id,
                    node_type="Risk",
                    label=f"{r.severity} ({r.risk_score}/25): {r.title}",
                    provenance="ai_inferred",
                    metadata_json={"likelihood": r.likelihood, "impact": r.impact, "score": r.risk_score},
                )
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:{f_node_id}->{r_node_id}",
                    organization_id=org_id,
                    source_node_id=f_node_id,
                    target_node_id=r_node_id,
                    relation_type="EXPOSES_RISK",
                    provenance="ai_inferred",
                    confidence=0.9,
                )

            if f.remediation_task:
                rem = f.remediation_task
                rem_node_id = f"rem:{rem.id}"
                rem_prov = "verified" if rem.approval_status == "Approved" else "ai_inferred"
                cls._upsert_node(
                    db,
                    node_id=rem_node_id,
                    organization_id=org_id,
                    node_type="Remediation",
                    label=f"{rem.priority}: {rem.title}",
                    provenance=rem_prov,
                    metadata_json={"approval_status": rem.approval_status, "assigned_to": rem.assigned_to},
                )
                cls._upsert_edge(
                    db,
                    edge_id=f"edge:{f_node_id}->{rem_node_id}",
                    organization_id=org_id,
                    source_node_id=f_node_id,
                    target_node_id=rem_node_id,
                    relation_type="MITIGATED_BY_REMEDIATION",
                    provenance=rem_prov,
                    confidence=0.92,
                )

        db.flush()
        nodes = db.query(KGNode).filter(KGNode.organization_id == org_id).all()
        edges = db.query(KGEdge).filter(KGEdge.organization_id == org_id).all()
        return {
            "node_count": len(nodes),
            "edge_count": len(edges),
            "verified_edges": sum(1 for e in edges if e.provenance == "verified"),
            "ai_inferred_edges": sum(1 for e in edges if e.provenance == "ai_inferred"),
        }

    @classmethod
    def get_graph_view(
        cls,
        db: Session,
        org_id: str,
        node_type: Optional[str] = None,
        provenance: Optional[str] = None,
    ) -> Dict[str, Any]:
        nodes_q = db.query(KGNode).filter(KGNode.organization_id == org_id)
        if node_type:
            nodes_q = nodes_q.filter(KGNode.node_type == node_type)
        if provenance:
            nodes_q = nodes_q.filter(KGNode.provenance == provenance)
        nodes = nodes_q.all()
        node_ids = {n.id for n in nodes}

        edges_q = db.query(KGEdge).filter(KGEdge.organization_id == org_id)
        if provenance:
            edges_q = edges_q.filter(KGEdge.provenance == provenance)
        edges = [
            e for e in edges_q.all()
            if (not node_type) or (e.source_node_id in node_ids or e.target_node_id in node_ids)
        ]

        return {
            "nodes": [
                {
                    "id": n.id,
                    "node_type": n.node_type,
                    "label": n.label,
                    "label_bn": n.label_bn,
                    "jurisdiction": n.jurisdiction,
                    "authority_tier": n.authority_tier,
                    "provenance": n.provenance,
                    "source_ref": n.source_ref,
                    "metadata": n.metadata_json or {},
                }
                for n in nodes
            ],
            "edges": [
                {
                    "id": e.id,
                    "source": e.source_node_id,
                    "target": e.target_node_id,
                    "relation_type": e.relation_type,
                    "provenance": e.provenance,
                    "confidence": e.confidence,
                    "evidence_ref": e.evidence_ref,
                }
                for e in edges
            ],
            "summary": {
                "total_nodes": len(nodes),
                "total_edges": len(edges),
                "verified_nodes": sum(1 for n in nodes if n.provenance == "verified"),
                "ai_inferred_nodes": sum(1 for n in nodes if n.provenance == "ai_inferred"),
                "verified_edges": sum(1 for e in edges if e.provenance == "verified"),
                "ai_inferred_edges": sum(1 for e in edges if e.provenance == "ai_inferred"),
            },
        }
