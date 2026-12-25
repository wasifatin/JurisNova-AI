import hashlib
import hmac
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional, Union

from sqlalchemy.orm import Session

from app.models.all_models import AuditLog, Document, User

HASH_ALGORITHM = "SHA-256"
INTEGRITY_VERIFIED = "INTEGRITY VERIFIED"
INTEGRITY_CHECK_FAILED = "INTEGRITY CHECK FAILED"
INTEGRITY_SCOPE_NOTICE = (
    "SHA-256 verifies byte-level integrity against the fingerprint recorded at upload time; "
    "it does not establish legal authenticity or prove the identity of the document creator."
)


def compute_sha256_bytes(content: bytes) -> str:
    """Compute a lowercase hexadecimal SHA-256 digest for raw document bytes."""
    return hashlib.sha256(content).hexdigest()


def compute_sha256_file(file_path: Union[str, Path], chunk_size: int = 65536) -> str:
    """Stream a file in binary chunks and compute its SHA-256 digest via hashlib."""
    digest = hashlib.sha256()
    with open(file_path, "rb") as handle:
        for chunk in iter(lambda: handle.read(chunk_size), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_file_integrity(
    file_path: Optional[Union[str, Path]],
    expected_hash: Optional[str],
) -> Dict[str, Any]:
    """
    Recalculate the SHA-256 hash of a stored document and compare it with expected_hash.

    Returns a dictionary containing:
      - status: 'INTEGRITY VERIFIED' or 'INTEGRITY CHECK FAILED'
      - verified: bool
      - expected_hash: normalized original hash or None
      - recalculated_hash: recalculated SHA-256 hex digest or None
      - algorithm: 'SHA-256'
      - reason: clear diagnostic explanation
      - scope_notice: limitation notice
    """
    normalized_expected = expected_hash.strip().lower() if expected_hash else None
    if not normalized_expected:
        return {
            "status": INTEGRITY_CHECK_FAILED,
            "verified": False,
            "expected_hash": None,
            "recalculated_hash": None,
            "algorithm": HASH_ALGORITHM,
            "reason": "No original SHA-256 hash is stored for this document.",
            "scope_notice": INTEGRITY_SCOPE_NOTICE,
        }

    path = Path(file_path) if file_path else None
    if not path or not path.is_file():
        return {
            "status": INTEGRITY_CHECK_FAILED,
            "verified": False,
            "expected_hash": normalized_expected,
            "recalculated_hash": None,
            "algorithm": HASH_ALGORITHM,
            "reason": "Evidence file is missing from storage and could not be hashed.",
            "scope_notice": INTEGRITY_SCOPE_NOTICE,
        }

    try:
        recalculated = compute_sha256_file(path).lower()
    except OSError:
        return {
            "status": INTEGRITY_CHECK_FAILED, "verified": False,
            "expected_hash": normalized_expected, "recalculated_hash": None,
            "algorithm": HASH_ALGORITHM, "reason": "Stored file could not be read.",
            "scope_notice": INTEGRITY_SCOPE_NOTICE,
        }
    is_match = hmac.compare_digest(recalculated, normalized_expected)

    if is_match:
        return {
            "status": INTEGRITY_VERIFIED,
            "verified": True,
            "expected_hash": normalized_expected,
            "recalculated_hash": recalculated,
            "algorithm": HASH_ALGORITHM,
            "reason": "Recalculated SHA-256 hash matches the original stored fingerprint.",
            "scope_notice": INTEGRITY_SCOPE_NOTICE,
        }

    return {
        "status": INTEGRITY_CHECK_FAILED,
        "verified": False,
        "expected_hash": normalized_expected,
        "recalculated_hash": recalculated,
        "algorithm": HASH_ALGORITHM,
        "reason": "Recalculated SHA-256 hash does not match the original stored fingerprint.",
        "scope_notice": INTEGRITY_SCOPE_NOTICE,
    }


def verify_document_record(
    db: Session,
    doc: Document,
    actor: Optional[User] = None,
    record_audit: bool = True,
    ip_address: str = "127.0.0.1",
) -> Dict[str, Any]:
    """
    Verify a Document ORM record against its stored SHA-256 fingerprint,
    update verification status/timestamp, and record an AuditLog entry.
    """
    verified_at = datetime.now(timezone.utc)
    result = verify_file_integrity(doc.file_path, doc.sha256_hash)

    if (doc.doc_metadata or {}).get("integrity_reference") == "demo_original":
        result["scope_notice"] = "Compared with the bundled demo original. No upload fingerprint was available."
        if result["verified"]:
            result["reason"] = "The file matches the bundled demo original."

    doc.integrity_status = result["status"]
    doc.last_verified_at = verified_at

    meta = dict(doc.doc_metadata or {})
    if doc.sha256_hash:
        meta["sha256_hash"] = doc.sha256_hash
    meta["hash_algorithm"] = doc.hash_algorithm or HASH_ALGORITHM
    meta["integrity_status"] = result["status"]
    meta["last_verified_at"] = verified_at.isoformat()
    doc.doc_metadata = meta

    if record_audit:
        db.add(
            AuditLog(
                organization_id=doc.organization_id,
                user_id=actor.id if actor else None,
                user_email=actor.email if actor else None,
                action="EVIDENCE_INTEGRITY_VERIFIED" if result["verified"] else "EVIDENCE_INTEGRITY_FAILED",
                resource_type="Document",
                resource_id=doc.id,
                ip_address=ip_address or "127.0.0.1",
                details={
                    "document_id": doc.id,
                    "file_name": doc.file_name,
                    "file_size": doc.file_size,
                    "upload_timestamp": doc.created_at.isoformat() if doc.created_at else None,
                    "algorithm": result["algorithm"],
                    "stored_hash": result["expected_hash"],
                    "recalculated_hash": result["recalculated_hash"],
                    "status": result["status"],
                    "reason": result["reason"],
                },
            )
        )

    db.commit()
    db.refresh(doc)

    return {
        "document_id": doc.id,
        "title": doc.title,
        "file_name": doc.file_name,
        "file_type": doc.file_type,
        "file_size": doc.file_size,
        "upload_timestamp": doc.created_at,
        "algorithm": doc.hash_algorithm or HASH_ALGORITHM,
        "sha256_hash": result["expected_hash"],
        "recalculated_hash": result["recalculated_hash"],
        "status": result["status"],
        "verified": result["verified"],
        "verified_at": verified_at,
        "reason": result["reason"],
        "scope_notice": result["scope_notice"],
        "metadata": doc.doc_metadata or {},
    }
