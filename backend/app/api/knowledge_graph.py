from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_org, get_current_user
from app.core.database import get_db
from app.models.all_models import User
from app.services.knowledge_graph import JusticeKnowledgeGraphService

router = APIRouter(prefix="/knowledge-graph", tags=["Justice Knowledge Graph"])


@router.get("")
def get_knowledge_graph(
    node_type: Optional[str] = Query(None),
    provenance: Optional[str] = Query(None),
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    graph = JusticeKnowledgeGraphService.get_graph_view(
        db=db,
        org_id=org.id,
        node_type=node_type,
        provenance=provenance,
    )
    if graph["summary"]["total_nodes"] == 0:
        JusticeKnowledgeGraphService.sync_organization_graph(db, org.id)
        db.commit()
        graph = JusticeKnowledgeGraphService.get_graph_view(
            db=db,
            org_id=org.id,
            node_type=node_type,
            provenance=provenance,
        )
    return graph


@router.post("/sync")
def sync_knowledge_graph(
    org=Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    stats = JusticeKnowledgeGraphService.sync_organization_graph(db, org.id)
    db.commit()
    return {"status": "synced", "organization_id": org.id, **stats}
