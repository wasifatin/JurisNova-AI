"""Install byte-backed examples only in the built-in demo organization."""
import re
from pathlib import Path
from uuid import uuid4

from app.api.documents import process_job, store_upload
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.all_models import Document, DocumentChunk, Evidence, Organization, User
from app.services.evidence_integrity import HASH_ALGORITHM, compute_sha256_bytes, verify_document_record

SAMPLES = Path(__file__).with_name("integrity_samples")
POLICIES = {
    "doc-data-retention-01": "Enterprise_Data_Retention_Policy_v2.4.pdf",
    "doc-access-control-02": "Access_Control_Standard_v3.1.docx",
    "doc-incident-resp-03": "Incident_Escalation_Framework_v1.8.pdf",
}
POLICY_DETAILS = {
    "doc-data-retention-01": ("Enterprise Data Retention & Storage Policy", "Internal Policy"),
    "doc-access-control-02": ("Identity & Privileged Access Control Specification", "Internal Policy"),
    "doc-incident-resp-03": ("Cybersecurity Incident Escalation Framework", "Procedure"),
}
AUDIT_FILES = ("Access-Review.pdf", "Removal-Record.docx", "Closure-Checklist.md", "Access-Log.txt")


def seed_integrity_samples():
    if not settings.DEMO_MODE or settings.production:
        return
    uploads = Path(settings.UPLOAD_DIR)
    uploads.mkdir(parents=True, exist_ok=True)
    with SessionLocal() as db:
        org = db.get(Organization, "org-acme-fintech-01")
        actor = db.get(User, "usr-super-admin-01")
        if not org or not actor:
            return
        docs = db.query(Document).filter_by(organization_id=org.id)
        # Recover legacy uploads before deciding which demo records are missing.
        # Never trust the current stored bytes as their own original fingerprint.
        names = (*AUDIT_FILES, *POLICIES.values())
        legacy = docs.filter(Document.sha256_hash.in_([""]) | Document.sha256_hash.is_(None)).all()
        for doc in legacy:
            metadata = doc.doc_metadata or {}
            digest = metadata.get("sha256_hash")
            if isinstance(digest, str) and re.fullmatch(r"[a-fA-F0-9]{64}", digest):
                doc.sha256_hash = digest.lower()
            elif doc.file_name in names and Path(doc.file_path).is_file():
                doc.sha256_hash = compute_sha256_bytes((SAMPLES / doc.file_name).read_bytes())
                doc.doc_metadata = {**metadata, "integrity_reference": "demo_original"}
            else:
                continue
            doc.hash_algorithm = HASH_ALGORITHM
            verify_document_record(db, doc, record_audit=False)

        # Older demo databases can have the organization but no policy placeholders.
        pending = {}
        for key, name in POLICIES.items():
            doc = docs.filter_by(id=key, file_name=name).first()
            if doc is None:
                pending[name] = POLICY_DETAILS[key]
                continue
            # Only replace the original seed placeholders, never real evidence.
            if doc.sha256_hash or Path(doc.file_path).exists():
                continue
            data = (SAMPLES / name).read_bytes()
            target = uploads / f"{org.id}_{uuid4().hex}{Path(name).suffix}"
            target.write_bytes(data)
            doc.file_path = str(target)
            doc.file_size = len(data)
            doc.sha256_hash = compute_sha256_bytes(data)
            doc.hash_algorithm = HASH_ALGORITHM
            chunks = db.query(DocumentChunk).filter_by(document_id=key).order_by(DocumentChunk.chunk_index).all()
            doc.page_count = len(chunks)
            for page, chunk in enumerate(chunks, 1):
                chunk.page_number = page
                db.query(Evidence).filter_by(document_id=key, section_title=chunk.section_title).update(
                    {"page_number": page}
                )
            verify_document_record(db, doc, record_audit=False)

        for name in AUDIT_FILES:
            title = "Demo - " + Path(name).stem.replace("-", " ")
            if name == "Access-Log.txt":
                title += " (edited copy)"
            pending[name] = (title, "Audit Evidence")

        for name, (title, category) in pending.items():
            source = SAMPLES / name
            data = source.read_bytes()
            if docs.filter_by(file_name=name, sha256_hash=compute_sha256_bytes(data)).first():
                continue
            doc = store_upload(data, name, source.suffix[1:], title, category,
                               "Bangladesh", "internal_policy", "en", org, actor, db)
            key = doc.id
            db.commit()
            process_job(key)
            db.refresh(doc)
            if name == "Access-Log.txt" and doc.status == "indexed":
                with Path(doc.file_path).open("ab") as stored:
                    stored.write(b"\nDEMO ONLY - This stored copy was edited after upload.\n")
            verify_document_record(db, doc, record_audit=False)
