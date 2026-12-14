from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.all_models import JurisdictionConflict, RegulatorySource, Requirement
from app.schemas.schemas import RegulatorySourceResponse, RequirementResponse
from app.api.deps import get_current_org
from app.services.embedding_service import EmbeddingService
from app.services.rag_engine import RAGEngine

router = APIRouter(prefix="/regulatory", tags=["Regulatory Knowledge Hub"])


@router.get("/sources", response_model=List[RegulatorySourceResponse])
def get_regulatory_sources(
    jurisdiction: Optional[str] = Query(None),
    authority_tier: Optional[str] = Query(None),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    query = db.query(RegulatorySource)
    if jurisdiction and jurisdiction.lower() != "all":
        query = query.filter(RegulatorySource.jurisdiction.ilike(f"%{jurisdiction}%"))
    if authority_tier:
        query = query.filter(RegulatorySource.source_authority_tier == authority_tier)
    return query.all()


@router.get("/sources/{source_id}", response_model=RegulatorySourceResponse)
def get_source_details(
    source_id: str,
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    source = db.query(RegulatorySource).filter(RegulatorySource.id == source_id).first()
    if not source:
        raise HTTPException(status_code=404, detail="Regulatory source not found")
    return source


@router.get("/requirements", response_model=List[RequirementResponse])
def list_requirements(
    source_id: Optional[str] = Query(None),
    domain: Optional[str] = Query(None),
    jurisdiction: Optional[str] = Query(None),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    query = db.query(Requirement)
    if source_id:
        query = query.filter(Requirement.source_id == source_id)
    if domain:
        query = query.filter(Requirement.domain.ilike(f"%{domain}%"))
    if jurisdiction and jurisdiction.lower() != "all":
        query = query.filter(Requirement.jurisdiction.ilike(f"%{jurisdiction}%"))
    return query.all()


@router.post("/requirements/search", response_model=List[RequirementResponse])
def search_requirements(
    payload: dict,
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    search_text = payload.get("query", "").strip()
    jurisdiction = payload.get("jurisdiction")
    if not search_text:
        return db.query(Requirement).limit(10).all()

    q = db.query(Requirement)
    if jurisdiction and jurisdiction.lower() != "all":
        q = q.filter(Requirement.jurisdiction.ilike(f"%{jurisdiction}%"))
    reqs = q.all()
    query_vec = EmbeddingService.generate_embedding(search_text)

    scored = []
    for r in reqs:
        r_vec = EmbeddingService.generate_embedding(f"{r.req_code} {r.title} {r.description}")
        sim = EmbeddingService.cosine_similarity(query_vec, r_vec)
        scored.append((sim, r))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [item[1] for item in scored[:8]]


@router.get("/conflicts")
def list_jurisdiction_conflicts(
    jurisdiction: Optional[str] = Query(None),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    conflicts = db.query(JurisdictionConflict).all()
    out = []
    for c in conflicts:
        if jurisdiction and jurisdiction.lower() != "all":
            if jurisdiction.lower() not in c.jurisdiction_a.lower() and jurisdiction.lower() not in c.jurisdiction_b.lower():
                continue
        out.append({
            "id": c.id,
            "conflict_code": c.conflict_code,
            "title": c.title,
            "jurisdiction_a": c.jurisdiction_a,
            "req_code_a": c.req_code_a,
            "jurisdiction_b": c.jurisdiction_b,
            "req_code_b": c.req_code_b,
            "conflict_summary": c.conflict_summary,
            "legal_resolution_note": c.legal_resolution_note,
            "requires_human_counsel": c.requires_human_counsel,
            "severity": c.severity,
        })
    return out


@router.post("/cross-jurisdiction-search")
def cross_jurisdiction_search(
    payload: Dict[str, Any],
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    query = str(payload.get("query", "")).strip()
    jurisdictions = payload.get("jurisdictions") or ["Bangladesh", "European Union", "United Kingdom", "United States"]
    if not query:
        raise HTTPException(status_code=400, detail="Query is required")

    by_jurisdiction: Dict[str, List[Dict[str, Any]]] = {}
    for jur in jurisdictions:
        by_jurisdiction[jur] = RAGEngine.hybrid_search(
            db=db,
            query=query,
            org_id=org.id,
            jurisdiction=jur,
            source_type="regulation",
            top_k=3,
            include_regulations=True,
        )

    conflicts = list_jurisdiction_conflicts(jurisdiction=None, org=org, db=db)
    return {
        "query": query,
        "jurisdictions_searched": jurisdictions,
        "results_by_jurisdiction": by_jurisdiction,
        "conflicts": conflicts,
    }
