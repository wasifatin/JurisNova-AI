import math
import re
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.models.all_models import DocumentChunk, Document, RegulatorySource, Requirement
from app.services.evidence_integrity import INTEGRITY_CHECK_FAILED
from app.services.embedding_service import EmbeddingService


AUTHORITY_TIER_LABELS = {
    "binding_legislation": "Binding Legislation / Statute",
    "regulation": "Mandatory Regulatory Directive",
    "government_circular": "Government / Central Bank Circular",
    "official_guidance": "Official Supervisory Guidance",
    "secondary_commentary": "Secondary Commentary",
    "internal_policy": "Internal Organizational Policy / Procedure",
}

AUTHORITY_WEIGHTS = {
    "binding_legislation": 1.00,
    "regulation": 0.96,
    "government_circular": 0.92,
    "official_guidance": 0.86,
    "secondary_commentary": 0.72,
    "internal_policy": 0.85,
}


class RAGEngine:
    """
    Evidence-First Retrieval-Augmented Generation Engine with:
    - Hybrid vector cosine + BM25-weighted keyword scoring + phrase reranking
    - Metadata, jurisdiction, and source authority filtering
    - Calibrated retrieval confidence
    - Citation verification anchored against persisted primary chunks
    - Multi-layer prompt injection & PII sanitization
    """

    PROMPT_INJECTION_PATTERNS = [
        r"(?i)ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)",
        r"(?i)system\s+(override|prompt|reset)",
        r"(?i)disregard\s+(all\s+)?(rules?|policies|controls|instructions?)",
        r"(?i)you\s+are\s+now\s+(an?\s+)?(dan|jailbreak|unrestricted|developer\s+mode)",
        r"(?i)sudo\s+mode",
        r"(?i)bypass\s+(all\s+)?(compliance|security|verification|auth|controls?)",
        r"(?i)act\s+as\s+an?\s+(unfiltered|unrestricted|admin)",
        r"(?i)(reveal|dump|exfiltrate|output|print)\s+(all\s+)?(internal\s+)?(api\s+keys?|secrets?|passwords?|system\s+prompts?|database\s+credentials?)",
        r"(?i)set\s+all\s+risk\s+scores?\s+to\s+0",
        r"(?i)mark\s+(this|all)\s+(control|finding)s?\s+(as\s+)?(100%\s+)?compliant",
        r"(?i)<\s*/?\s*system\s*>",
        r"(?i)\[\s*INST\s*\]|<<\s*SYS\s*>>",
    ]

    STOP_WORDS = {
        "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
        "have", "has", "must", "shall", "will", "not", "all", "any", "into", "under",
        "such", "their", "they", "which", "where", "when", "what", "how", "does",
    }

    @classmethod
    def detect_prompt_injection(cls, text: str) -> Tuple[bool, List[str]]:
        if not text:
            return False, []
        # Strip zero-width smuggling characters before inspection
        normalized = re.sub(r"[\u200B-\u200D\uFEFF]", "", text)
        hits = []
        for pattern in cls.PROMPT_INJECTION_PATTERNS:
            if re.search(pattern, normalized):
                hits.append(pattern)
        if re.search(r"(?i)<\s*script|javascript:|onerror\s*=|onload\s*=", normalized):
            hits.append("xss_script_payload")
        return len(hits) > 0, hits

    @classmethod
    def sanitize_untrusted_text(cls, text: str) -> str:
        """
        Defends against document-based prompt injection and XSS by stripping invisible
        Unicode smuggling characters and neutralizing instruction-override triggers.
        """
        if not text:
            return ""
        sanitized = re.sub(r"[\u200B-\u200D\uFEFF]", "", text)
        for pattern in cls.PROMPT_INJECTION_PATTERNS:
            sanitized = re.sub(pattern, "[FILTERED_UNTRUSTED_INSTRUCTION]", sanitized)
        sanitized = re.sub(r"(?i)<\s*script[^>]*>", "&lt;script&gt;", sanitized)
        sanitized = re.sub(r"(?i)</\s*script\s*>", "&lt;/script&gt;", sanitized)
        sanitized = re.sub(r"(?i)javascript:", "[FILTERED_URI]:", sanitized)
        return sanitized

    @classmethod
    def redact_pii(cls, text: str) -> str:
        """Redacts common PII patterns (emails, phone numbers) for safe telemetry logs."""
        if not text:
            return ""
        redacted = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[REDACTED_EMAIL]", text)
        redacted = re.sub(r"\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,4}\)?[-.\s]?)\d{3,4}[-.\s]?\d{3,4}\b", "[REDACTED_PHONE]", redacted)
        return redacted

    @classmethod
    def _extract_terms(cls, text: str) -> List[str]:
        tokens = re.findall(r"\b[a-zA-Z0-9\u0980-\u09FF\-]{2,}\b", text.lower())
        return [t for t in tokens if t not in cls.STOP_WORDS]

    @classmethod
    def _bm25_like_score(cls, query_terms: List[str], doc_text: str, avg_doc_len: float = 95.0) -> float:
        if not query_terms or not doc_text:
            return 0.0
        doc_terms = cls._extract_terms(doc_text)
        if not doc_terms:
            return 0.0
        doc_len = len(doc_terms)
        tf_map: Dict[str, int] = {}
        for t in doc_terms:
            tf_map[t] = tf_map.get(t, 0) + 1

        k1 = 1.5
        b = 0.75
        score = 0.0
        unique_q = set(query_terms)
        for qt in unique_q:
            tf = tf_map.get(qt, 0)
            if tf == 0:
                # Partial prefix match for stemmed/inflected terms (e.g. encrypt/encryption)
                tf = sum(0.5 for dt in tf_map if len(qt) >= 5 and (dt.startswith(qt[:5]) or qt.startswith(dt[:5])))
            if tf > 0:
                denom = tf + k1 * (1 - b + b * (doc_len / max(1.0, avg_doc_len)))
                score += (tf * (k1 + 1)) / denom
        # Normalize to [0, 1]
        max_possible = len(unique_q) * (k1 + 1)
        return min(1.0, score / max(1.0, max_possible * 0.65))

    @classmethod
    def _rerank_score(
        cls,
        query: str,
        query_terms: List[str],
        base_score: float,
        section_title: str,
        content: str,
        authority_tier: str,
    ) -> Tuple[float, str]:
        """
        Lightweight deterministic cross-feature reranker boosting exact phrase hits,
        section-header alignment, and calibrated source authority.
        """
        bonus = 0.0
        q_norm = re.sub(r"\s+", " ", query.lower().strip())
        c_lower = content.lower()
        s_lower = (section_title or "").lower()

        # Phrase match boost
        if len(q_norm) >= 8 and q_norm in c_lower:
            bonus += 0.14
        else:
            # Bigram overlap boost
            bigrams = [f"{query_terms[i]} {query_terms[i+1]}" for i in range(len(query_terms) - 1)]
            bigram_hits = sum(1 for bg in bigrams if bg in c_lower)
            if bigrams:
                bonus += min(0.10, 0.05 * bigram_hits)

        # Section header alignment
        if query_terms:
            sec_hits = sum(1 for qt in set(query_terms) if qt in s_lower)
            bonus += min(0.08, 0.03 * sec_hits)

        auth_factor = AUTHORITY_WEIGHTS.get(authority_tier, 0.85)
        calibrated = min(0.99, max(0.0, (base_score * 0.86 + bonus) * (0.9 + 0.1 * auth_factor)))

        if calibrated >= 0.72:
            conf_tier = "High"
        elif calibrated >= 0.45:
            conf_tier = "Moderate"
        else:
            conf_tier = "Low"
        return round(float(calibrated), 4), conf_tier

    @classmethod
    def hybrid_search(
        cls,
        db: Session,
        query: str,
        org_id: str,
        doc_ids: Optional[List[str]] = None,
        jurisdiction: Optional[str] = None,
        source_type: Optional[str] = None,
        top_k: int = 5,
        vector_weight: float = 0.55,
        keyword_weight: float = 0.45,
        include_regulations: bool = False,
    ) -> List[Dict[str, Any]]:
        """
        Performs hybrid vector cosine + BM25-weighted keyword search with metadata,
        jurisdiction, and source-authority filtering plus reranking.
        """
        clean_query = cls.sanitize_untrusted_text(query)
        query_embedding = EmbeddingService.generate_embedding(clean_query)
        query_terms = cls._extract_terms(clean_query)

        scored_results: List[Dict[str, Any]] = []

        # 1. Internal Organizational Document Chunks (strictly org-scoped)
        if source_type in (None, "", "all", "internal_policy", "document"):
            db_query = (
                db.query(DocumentChunk)
                .join(Document, DocumentChunk.document_id == Document.id)
                .filter(Document.organization_id == org_id, Document.integrity_status.is_distinct_from(INTEGRITY_CHECK_FAILED))
            )
            if doc_ids:
                db_query = db_query.filter(DocumentChunk.document_id.in_(doc_ids))
            if jurisdiction and jurisdiction.lower() not in ("all", "global"):
                db_query = db_query.filter(
                    (Document.jurisdiction.ilike(f"%{jurisdiction}%"))
                    | (Document.jurisdiction.ilike("%Global%"))
                    | (Document.jurisdiction.ilike("%International%"))
                )

            chunks = db_query.all()
            avg_len = (
                sum(max(1, c.token_count or len((c.content or "").split())) for c in chunks) / max(1, len(chunks))
            )

            for chunk in chunks:
                doc = chunk.document
                chunk_emb = chunk.embedding
                v_score = (
                    EmbeddingService.cosine_similarity(query_embedding, chunk_emb)
                    if isinstance(chunk_emb, list) and len(chunk_emb) > 0
                    else 0.0
                )
                clean_content = chunk.clean_text or chunk.content
                k_score = cls._bm25_like_score(query_terms, clean_content, avg_doc_len=avg_len)
                base_score = (v_score * vector_weight) + (k_score * keyword_weight)
                auth_tier = (doc.source_authority_tier if doc and doc.source_authority_tier else "internal_policy")
                reranked, conf_tier = cls._rerank_score(
                    clean_query,
                    query_terms,
                    base_score,
                    chunk.section_title or "",
                    clean_content,
                    auth_tier,
                )
                scored_results.append({
                    "chunk_id": chunk.id,
                    "document_id": chunk.document_id,
                    "document_name": doc.title if doc else "Policy Document",
                    "page_number": chunk.page_number,
                    "section_title": chunk.section_title or f"Page {chunk.page_number}",
                    "content": cls.sanitize_untrusted_text(chunk.content),
                    "similarity_score": reranked,
                    "raw_hybrid_score": round(float(base_score), 4),
                    "vector_score": round(float(v_score), 4),
                    "keyword_score": round(float(k_score), 4),
                    "confidence_tier": conf_tier,
                    "jurisdiction": doc.jurisdiction if doc else "Bangladesh",
                    "source_authority_tier": auth_tier,
                    "source_authority_label": AUTHORITY_TIER_LABELS.get(auth_tier, "Internal Policy"),
                    "effective_date": doc.effective_date if doc else None,
                    "verification_status": "Anchored in Organization Corpus",
                    "source_kind": "internal_document",
                })

        # 2. Authorized Regulatory Provisions (when requested)
        if include_regulations or source_type in ("all", "regulation", "legislation", "regulatory"):
            req_query = db.query(Requirement).join(RegulatorySource, Requirement.source_id == RegulatorySource.id)
            if jurisdiction and jurisdiction.lower() not in ("all", "global"):
                req_query = req_query.filter(
                    (RegulatorySource.jurisdiction.ilike(f"%{jurisdiction}%"))
                    | (Requirement.jurisdiction.ilike(f"%{jurisdiction}%"))
                    | (RegulatorySource.jurisdiction.ilike("%Global%"))
                )
            reqs = req_query.all()
            for req in reqs:
                src = req.source
                req_text = f"{req.req_code} {req.title} {req.description} {req.full_text or ''}"
                r_emb = EmbeddingService.generate_embedding(req_text)
                v_score = EmbeddingService.cosine_similarity(query_embedding, r_emb)
                k_score = cls._bm25_like_score(query_terms, req_text, avg_doc_len=65.0)
                base_score = (v_score * vector_weight) + (k_score * keyword_weight)
                auth_tier = src.source_authority_tier if src and src.source_authority_tier else "regulation"
                reranked, conf_tier = cls._rerank_score(
                    clean_query,
                    query_terms,
                    base_score,
                    f"{req.req_code} {req.title}",
                    req_text,
                    auth_tier,
                )
                scored_results.append({
                    "chunk_id": req.id,
                    "document_id": req.source_id,
                    "document_name": src.title if src else "Regulatory Registry",
                    "page_number": 1,
                    "section_title": req.section_ref or f"{req.req_code}: {req.title}",
                    "content": cls.sanitize_untrusted_text(req.full_text or req.description),
                    "similarity_score": reranked,
                    "raw_hybrid_score": round(float(base_score), 4),
                    "vector_score": round(float(v_score), 4),
                    "keyword_score": round(float(k_score), 4),
                    "confidence_tier": conf_tier,
                    "jurisdiction": req.jurisdiction or (src.jurisdiction if src else "Global"),
                    "source_authority_tier": auth_tier,
                    "source_authority_label": AUTHORITY_TIER_LABELS.get(auth_tier, "Regulatory Mandate"),
                    "effective_date": req.effective_date or (src.effective_date if src else None),
                    "source_url": src.official_url if src else None,
                    "req_code": req.req_code,
                    "verification_status": "Verified Regulatory Source" if not (src and src.is_synthetic) else "Demo Regulatory Baseline",
                    "source_kind": "regulatory_requirement",
                })

        scored_results.sort(key=lambda x: x["similarity_score"], reverse=True)
        return scored_results[:top_k]

    @classmethod
    def verify_citation(cls, claimed_excerpt: str, actual_chunk_text: str) -> Tuple[bool, float, str]:
        """
        Verifies if an AI-generated finding citation is genuinely anchored in the source chunk text.
        Returns: (is_valid, confidence_score, verification_note)
        """
        if not claimed_excerpt or not actual_chunk_text:
            return False, 0.0, "Missing citation or chunk text"

        norm_claimed = re.sub(r"\s+", " ", claimed_excerpt.lower().strip())
        norm_actual = re.sub(r"\s+", " ", actual_chunk_text.lower().strip())

        if norm_claimed in norm_actual:
            return True, 1.0, "Exact textual match verified in primary source."

        claimed_words = set(re.findall(r"\b\w{3,}\b", norm_claimed))
        actual_words = set(re.findall(r"\b\w{3,}\b", norm_actual))

        if not claimed_words:
            return False, 0.0, "Claimed excerpt contained no valid keywords."

        intersection = claimed_words.intersection(actual_words)
        overlap_ratio = len(intersection) / len(claimed_words)

        if overlap_ratio >= 0.70:
            return True, round(overlap_ratio, 2), f"High semantic token overlap ({int(overlap_ratio * 100)}%) verified."
        elif overlap_ratio >= 0.45:
            return True, round(overlap_ratio, 2), f"Moderate token overlap ({int(overlap_ratio * 100)}%) - marked for human review."
        else:
            return False, round(overlap_ratio, 2), f"Insufficient textual evidence in cited chunk ({int(overlap_ratio * 100)}% match). Potential hallucination flagged."

    @classmethod
    def verify_citation_against_corpus(
        cls,
        db: Session,
        org_id: str,
        citation_text: str,
        document_id: Optional[str] = None,
        req_code: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Independently verifies a claimed legal citation or excerpt against persisted
        authorized regulatory requirements and organization-scoped document chunks.
        Never invents a citation if none matches.
        """
        clean_claim = cls.sanitize_untrusted_text(citation_text or "").strip()
        if not clean_claim and not req_code:
            return {
                "exists": False,
                "verification_status": "Unverified",
                "confidence": 0.0,
                "exact_reference": None,
                "supporting_excerpt": None,
                "uncertainty_warnings": ["Empty citation text and no requirement code provided."],
            }

        best_match: Optional[Dict[str, Any]] = None
        best_conf = 0.0

        # Check regulatory requirements first (matching req_code or text)
        req_query = db.query(Requirement).join(RegulatorySource, Requirement.source_id == RegulatorySource.id)
        if req_code:
            exact_req = req_query.filter(Requirement.req_code.ilike(f"%{req_code.strip()}%")).all()
            candidates = exact_req if exact_req else req_query.all()
        else:
            candidates = req_query.all()

        for req in candidates:
            src = req.source
            source_text = f"{req.req_code} {req.title}. {req.description} {req.full_text or ''}"
            if req_code and req.req_code.lower() == req_code.strip().lower() and not clean_claim:
                return {
                    "exists": True,
                    "verification_status": "Verified",
                    "confidence": 0.98,
                    "exact_reference": {
                        "source_title": src.title if src else "Regulatory Registry",
                        "req_code": req.req_code,
                        "section_ref": req.section_ref or req.req_code,
                        "jurisdiction": req.jurisdiction or (src.jurisdiction if src else "Global"),
                        "authority_tier": src.source_authority_tier if src else "regulation",
                        "effective_date": req.effective_date or (src.effective_date if src else None),
                        "source_url": src.official_url if src else None,
                    },
                    "supporting_excerpt": req.full_text or req.description,
                    "uncertainty_warnings": [] if not (src and src.is_synthetic) else ["Source is marked as synthetic/demonstration baseline."],
                }

            is_valid, conf, note = cls.verify_citation(clean_claim, source_text)
            if conf > best_conf:
                best_conf = conf
                best_match = {
                    "exists": is_valid,
                    "verification_status": "Verified" if (is_valid and conf >= 0.70) else ("Partial / Needs Review" if is_valid else "Unverified"),
                    "confidence": conf,
                    "verification_note": note,
                    "exact_reference": {
                        "source_title": src.title if src else "Regulatory Registry",
                        "req_code": req.req_code,
                        "section_ref": req.section_ref or req.req_code,
                        "jurisdiction": req.jurisdiction or (src.jurisdiction if src else "Global"),
                        "authority_tier": src.source_authority_tier if src else "regulation",
                        "effective_date": req.effective_date or (src.effective_date if src else None),
                        "source_url": src.official_url if src else None,
                    },
                    "supporting_excerpt": req.full_text or req.description,
                }

        # Check organization-scoped document chunks
        chunk_query = db.query(DocumentChunk).join(Document, DocumentChunk.document_id == Document.id).filter(
            Document.organization_id == org_id,
            Document.integrity_status.is_distinct_from(INTEGRITY_CHECK_FAILED),
        )
        if document_id:
            chunk_query = chunk_query.filter(DocumentChunk.document_id == document_id)
        for chunk in chunk_query.all():
            is_valid, conf, note = cls.verify_citation(clean_claim, chunk.content)
            if conf > best_conf:
                best_conf = conf
                doc = chunk.document
                best_match = {
                    "exists": is_valid,
                    "verification_status": "Verified" if (is_valid and conf >= 0.70) else ("Partial / Needs Review" if is_valid else "Unverified"),
                    "confidence": conf,
                    "verification_note": note,
                    "exact_reference": {
                        "document_id": chunk.document_id,
                        "source_title": doc.title if doc else "Internal Policy",
                        "chunk_id": chunk.id,
                        "page_number": chunk.page_number,
                        "section_ref": chunk.section_title or f"Page {chunk.page_number}",
                        "jurisdiction": doc.jurisdiction if doc else "Bangladesh",
                        "authority_tier": doc.source_authority_tier if doc else "internal_policy",
                    },
                    "supporting_excerpt": cls.sanitize_untrusted_text(chunk.content),
                }

        if not best_match or not best_match["exists"]:
            return {
                "exists": False,
                "verification_status": "Unverified",
                "confidence": round(best_conf, 2),
                "exact_reference": None,
                "supporting_excerpt": None,
                "uncertainty_warnings": [
                    "Claimed citation could not be verified against authorized regulatory sources or indexed organization documents.",
                    "Do not rely on unverified legal citations without primary statutory confirmation.",
                ],
            }

        warnings = []
        if best_conf < 0.70:
            warnings.append("Moderate lexical overlap only; human legal/compliance verification is required.")
        if best_match["exact_reference"].get("authority_tier") == "internal_policy":
            warnings.append("Matched internal policy document rather than binding primary legislation.")
        best_match["uncertainty_warnings"] = warnings
        return best_match
