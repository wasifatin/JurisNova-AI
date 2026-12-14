import os
import uuid
from typing import List
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.config import settings
from app.models.all_models import Document, DocumentChunk, DocumentVersion, AuditLog, User
from app.schemas.schemas import DocumentResponse, DocumentChunkResponse
from app.api.deps import get_current_org, require_roles
from app.services.document_processor import DocumentProcessor
from app.services.embedding_service import EmbeddingService
from app.services.rag_engine import RAGEngine
from app.services.knowledge_graph import JusticeKnowledgeGraphService

router = APIRouter(prefix="/documents", tags=["Document Intelligence & RAG Pipeline"])

ALLOWED_EXTENSIONS = {"pdf", "docx", "doc", "txt", "md"}


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(None),
    category: str = Form("Internal Policy"),
    jurisdiction: str = Form("Bangladesh"),
    source_authority_tier: str = Form("internal_policy"),
    language: str = Form("en"),
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer"])),
    db: Session = Depends(get_db),
):
    raw_filename = os.path.basename(file.filename or "document.txt")
    ext = raw_filename.split(".")[-1].lower() if "." in raw_filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )

    content_bytes = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    file_title = title or raw_filename.rsplit(".", 1)[0].replace("_", " ").title()
    saved_file_name = f"{org.id}_{uuid.uuid4().hex[:12]}_{raw_filename}"
    file_path = os.path.join(settings.UPLOAD_DIR, saved_file_name)

    with open(file_path, "wb") as buffer:
        buffer.write(content_bytes)

    file_size = len(content_bytes)

    doc_record = Document(
        organization_id=org.id,
        title=file_title,
        file_name=raw_filename,
        file_type=ext,
        file_size=file_size,
        file_path=file_path,
        category=category,
        source_authority_tier=source_authority_tier,
        jurisdiction=jurisdiction,
        language=language,
        status="extracting",
        doc_metadata={"uploader": user.full_name, "version": "1.0"},
    )
    db.add(doc_record)
    db.flush()

    try:
        pages_data = DocumentProcessor.process_file(file_path, ext)
        doc_record.page_count = max(1, len(pages_data))
        doc_record.status = "chunking"

        chunks = DocumentProcessor.chunk_document(pages_data)
        doc_record.chunk_count = len(chunks)

        injection_hits = 0
        for c in chunks:
            has_inj, _ = RAGEngine.detect_prompt_injection(c["content"])
            if has_inj:
                injection_hits += 1
            sanitized_clean = RAGEngine.sanitize_untrusted_text(c["clean_text"])
            chunk_rec = DocumentChunk(
                document_id=doc_record.id,
                chunk_index=c["chunk_index"],
                content=sanitized_clean,
                clean_text=sanitized_clean,
                page_number=c["page_number"],
                section_title=c["section_title"],
                token_count=c["token_count"],
                embedding=EmbeddingService.generate_embedding(sanitized_clean),
            )
            db.add(chunk_rec)

        doc_record.doc_metadata = {
            "uploader": user.full_name,
            "version": "1.0",
            "injection_patterns_neutralized": injection_hits,
        }

        db.add(
            DocumentVersion(
                document_id=doc_record.id,
                version_number="1.0",
                change_summary="Initial document ingestion and RAG vector indexing.",
                file_path=file_path,
            )
        )
        doc_record.status = "indexed"

        db.add(
            AuditLog(
                organization_id=org.id,
                user_id=user.id,
                user_email=user.email,
                action="DOCUMENT_UPLOADED",
                resource_type="Document",
                resource_id=doc_record.id,
                details={
                    "title": file_title,
                    "chunks": len(chunks),
                    "pages": doc_record.page_count,
                    "injection_patterns_neutralized": injection_hits,
                },
            )
        )
        db.flush()
        JusticeKnowledgeGraphService.sync_organization_graph(db, org.id)
        db.commit()
        db.refresh(doc_record)
        return doc_record

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Document processing failed: {str(e)}")


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    return (
        db.query(Document)
        .filter(Document.organization_id == org.id)
        .order_by(Document.created_at.desc())
        .all()
    )


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document_details(
    doc_id: str,
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == doc_id, Document.organization_id == org.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.get("/{doc_id}/chunks", response_model=List[DocumentChunkResponse])
def get_document_chunks(
    doc_id: str,
    org=Depends(get_current_org),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == doc_id, Document.organization_id == org.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    return (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == doc_id)
        .order_by(DocumentChunk.chunk_index.asc())
        .all()
    )


@router.delete("/{doc_id}")
def delete_document(
    doc_id: str,
    org=Depends(get_current_org),
    user: User = Depends(require_roles(["Super Administrator", "Organization Administrator", "Compliance Officer"])),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == doc_id, Document.organization_id == org.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    db.add(
        AuditLog(
            organization_id=org.id,
            user_id=user.id,
            user_email=user.email,
            action="DOCUMENT_DELETED",
            resource_type="Document",
            resource_id=doc.id,
            details={"title": doc.title},
        )
    )
    db.delete(doc)
    db.commit()
    return {"status": "success", "message": f"Document '{doc.title}' deleted successfully."}
