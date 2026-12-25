import re
from typing import List, Dict, Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token
from app.models.all_models import Requirement, User
from app.core.config import settings
from app.models.governance_models import PublicProject
from app.schemas.schemas import GovernanceAssistantQuery, GovernanceAssistantResponse, CitationItem
from app.api.deps import get_current_org, get_current_user
from app.services.rag_engine import RAGEngine
from app.services.embedding_service import EmbeddingService
from app.services.llm_provider import LLMProviderService
from app.services.legal_reasoning import LEGAL_INFORMATION_DISCLAIMER

router = APIRouter(prefix="/assistant", tags=["Governance AI Assistant"])


def is_bangla_text(text: str) -> bool:
    return bool(re.search(r"[\u0980-\u09FF]", text))


@router.post("/chat", response_model=GovernanceAssistantResponse)
async def ask_governance_assistant(
    payload: GovernanceAssistantQuery,
    org=Depends(get_current_org),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = payload.query.strip()
    is_bn = is_bangla_text(query)
    q_lower = query.lower()
    runtime_info = LLMProviderService.get_active_runtime_info()

    # -------------------------------------------------------------
    # 1. Operational Public Sector Governance Q&A Engine (Dhaka DCSA Twin)
    # -------------------------------------------------------------
    gov_keywords = [
        "waste", "garbage", "trash", "বর্জ্য", "ময়লা",
        "health", "governance health", "সুশাসন", "সূচক",
        "ward", "ওয়ার্ড", "backlog", "সেবা", "service",
        "project", "প্রকল্প", "variance", "অগ্রগতি",
        "procurement", "proc", "proc-2026-041", "contract", "ক্রয়",
        "budget", "বাজেট", "expenditure", "খরচ",
        "signal", "সংকেত", "investigation", "তদন্ত",
        "dhaka", "dcsa", "city",
    ]
    is_gov_query = any(k in q_lower for k in gov_keywords)

    if settings.DEMO_MODE and is_gov_query:
        if any(w in q_lower for w in ["waste", "বর্জ্য", "garbage", "high-priority", "সমস্যা"]):
            p1 = db.query(PublicProject).filter(PublicProject.project_code == "PRJ-2026-001").first()
            if is_bn:
                answer = "বর্জ্য সংগ্রহ সেবার মান হ্রাসের কারণে এটি একটি উচ্চ-অগ্রাধিকারের (High Priority) সুশাসন সংকেত হিসেবে চিহ্নিত হয়েছে। সাম্প্রতিক প্রতিবেদনে চার প্রশাসনিক ওয়ার্ডে বর্জ্য সংক্রান্ত নাগরিক অভিযোগ ৩১% বৃদ্ধি পেয়েছে এবং গড় সমাধান সময় ১৮% দীর্ঘায়িত হয়েছে।"
                evidence = "১,৫০০ সিন্থেটিক নাগরিক অভিযোগের মধ্যে ৬২০টি বর্জ্য সংক্রান্ত। এর ৭৮% (৪৮৪টি অভিযোগ) ওয়ার্ড ২, ৫, ৮ এবং ১২ তে ঘনীভূত। প্রকল্প PRJ-2026-001 (অনুমোদিত ৳৫০ কোটি) এর প্রকৃত অগ্রগতি মাত্র ৫৪% (পরিকল্পিত ৮০% এর বিপরীতে) এবং সম্পর্কিত ক্রয় চুক্তি PROC-2026-041 এর সার্ভিস ডেপ্লয়মেন্ট সেপ্টেম্বর ২০২৬ এর পর বিলম্বিত।"
                affected = "ওয়ার্ড ২, ওয়ার্ড ৫, ওয়ার্ড ৮, এবং ওয়ার্ড ১২ (ঢাকা সিটি সার্ভিসেস অথরিটি)"
                related = f"প্রকল্প: PRJ-2026-001 ({p1.project_name if p1 else 'Waste Management Improvement'}), ক্রয় চুক্তি: PROC-2026-041 (৳১৮.৫ কোটি), বাজেট লাইন: ৳৫০ কোটি"
                explanation = "চুক্তি PROC-2026-041 এর অধীনে ৩৫টি ভারী কম্প্যাক্টর যান সরবরাহ ও কাস্টমস ক্লিয়ারেন্স বিলম্বিত হওয়ার কারণে সংগৃহীত বর্জ্য পরিবহনে ঘাটতি তৈরি হতে পারে।"
                confidence = "৮৭% (Deterministic Cross-Source Indicator)"
                next_steps = "১. প্রকল্প মাইলস্টোন পর্যালোচনা আহ্বান করুন। ২. PROC-2026-041 এর সার্ভিস ডেপ্লয়মেন্ট মাইলস্টোন যাচাই করুন। ৩. অ্যাকশন সেন্টারে তদন্ত শুরু করুন।"
            else:
                answer = "Waste collection is flagged as a High-Priority governance signal because cross-data correlation shows a 31% surge in citizen grievances, an 18% increase in resolution duration, and a 14% drop in overall service delivery performance across four synchronized wards."
                evidence = "Derived from 620 synthetic waste complaints (78% concentrated in Wards 2, 5, 8, 12), linked project PRJ-2026-001 displaying 54% actual physical progress against 80% planned, and contract PROC-2026-041 (৳18.5 Cr) delayed beyond September 2026."
                affected = "Ward 2 (Mirpur East), Ward 5 (Mohammadpur West), Ward 8 (Khilgaon), Ward 12 (Mirpur South)"
                related = "Project PRJ-2026-001 (Approved Budget ৳50 Cr), Procurement PROC-2026-041 (Contract Amount ৳18.5 Cr)"
                explanation = "Delayed deployment of 35 specialized compactor trucks under procurement contract PROC-2026-041 combined with transfer station capacity bottlenecks."
                confidence = "87% (Deterministic Cross-Source Indicator)"
                next_steps = "1. Request a formal project milestone status review for PRJ-2026-001. 2. Verify procurement timeline. 3. Open an investigation in the Action Center."

            structured_text = (
                f"1. ANSWER:\n{answer}\n\n2. EVIDENCE:\n{evidence}\n\n3. AFFECTED AREA:\n{affected}\n\n"
                f"4. RELATED DATA:\n{related}\n\n5. POSSIBLE EXPLANATION:\n{explanation}\n\n"
                f"6. CONFIDENCE:\n{confidence}\n\n7. RECOMMENDED NEXT STEP:\n{next_steps}"
            )
            citations = [
                CitationItem(document_id="EVD-SIG-001", document_name="Governance Signal: SIG-GOV-2026-001", page_number=1, section="Hero Signal Matrix", excerpt="31% Waste Complaint Increase across W2, W5, W8, W12", confidence=0.87, source_type="Governance Signal"),
                CitationItem(document_id="PRJ-2026-001", document_name="Waste Management Service Improvement", page_number=1, section="Quarterly Milestone Progress", excerpt="Approved Budget ৳50 Cr, Planned 80%, Actual 54%", confidence=0.92, source_type="Project Performance Record"),
                CitationItem(document_id="PROC-2026-041", document_name="Contract PROC-2026-041 (Service Deployment)", page_number=1, section="Milestone Review", excerpt="Milestone 'Service Deployment' delayed beyond September 2026.", confidence=0.89, source_type="Procurement Intelligence"),
            ]
            return GovernanceAssistantResponse(
                query=query,
                evidence_found=True,
                retrieved_evidence=evidence,
                interpretation=structured_text,
                recommendations=next_steps,
                citations=citations,
                uncertainty_level="Low (Synthetic Municipal Dataset)",
                disclaimer=LEGAL_INFORMATION_DISCLAIMER,
                model_transparency=runtime_info,
                translation_notice="বাংলা output is an unofficial operational summary; source schema is synthetic Dhaka DCSA dataset." if is_bn else None,
            )

        elif any(w in q_lower for w in ["health", "সূচক", "সুশাসন"]):
            if is_bn:
                answer = "সামগ্রিক সুশাসন সূচক (Governance Health Score) বর্তমানে ৭৪ / ১০০ এ অবস্থান করছে। এটি একটি AI-সহায়ক প্রশাসনিক প্রস্তুতি সূচক।"
                evidence = "সেবা প্রদান সূচক ৪% কমে ৮২ এবং অভিযোগ নিষ্পত্তির হার ১২% কমে ৫৫ এ নেমেছে।"
                affected = "ঢাকা সিটি সার্ভিসেস অথরিটির ১২টি ওয়ার্ড"
                related = "Service Delivery (45%), Procurement (25%), Satisfaction (15%), Projects (10%), Resolution (5%)"
                explanation = "বর্জ্য ও পানি সংক্রান্ত অভিযোগের সমাধান বিলম্বের কারণে সূচকে নিম্নমুখী চাপ সৃষ্টি হয়েছে।"
                confidence = "১০০% (নির্ধারিত গাণিতিক সূত্র)"
                next_steps = "ওয়ার্ড ১২ সহ ক্ষতিগ্রস্ত ৪টি ওয়ার্ডে বিশেষ নজরদারি ও প্রতিকার চালানো।"
            else:
                answer = "The computed Governance Health Score currently stands at 74 / 100, categorized as an 'AI-assisted governance readiness indicator'."
                evidence = "Weighted index: Service Delivery (45% * 82) + Citizen Satisfaction (15% * 68) + Project Progress (10% * 61) + Procurement (25% * 74) + Complaint Resolution (5% * 55) = 74.45 -> 74/100."
                affected = "All 12 Wards of Dhaka City Services Authority"
                related = "5-month historical trajectory: Jul(77) -> Aug(76) -> Sep(75) -> Oct(74) -> Nov(74)"
                explanation = "Driven by waste complaint backlog and localized resolution lead-time expansion."
                confidence = "100% (Deterministic Application Formula)"
                next_steps = "Accelerate backlog clearance in anomaly Wards 2, 5, 8, and 12."

            structured_text = (
                f"1. ANSWER:\n{answer}\n\n2. EVIDENCE:\n{evidence}\n\n3. AFFECTED AREA:\n{affected}\n\n"
                f"4. RELATED DATA:\n{related}\n\n5. POSSIBLE EXPLANATION:\n{explanation}\n\n"
                f"6. CONFIDENCE:\n{confidence}\n\n7. RECOMMENDED NEXT STEP:\n{next_steps}"
            )
            return GovernanceAssistantResponse(
                query=query,
                evidence_found=True,
                retrieved_evidence=evidence,
                interpretation=structured_text,
                recommendations=next_steps,
                citations=[
                    CitationItem(document_id="GOV-HEALTH-ALGO", document_name="Governance Health Deterministic Index", page_number=1, section="Composite Score Methodology", excerpt="0.45*82 + 0.15*68 + 0.10*61 + 0.25*74 + 0.05*55 = 74/100", confidence=1.0, source_type="Deterministic KPI Engine")
                ],
                uncertainty_level="Low",
                disclaimer=LEGAL_INFORMATION_DISCLAIMER,
                model_transparency=runtime_info,
                translation_notice="বাংলা summary is unofficial; underlying KPI calculation is deterministic." if is_bn else None,
            )

        elif any(w in q_lower for w in ["budget", "বাজেট", "variance", "পার্থক্য"]):
            if is_bn:
                answer = "প্রকল্প PRJ-2026-005 এ ৭৫% আর্থিক ব্যয়ের বিপরীতে ৩৯% বাস্তব অগ্রগতি চিহ্নিত হয়েছে।"
                evidence = "অনুমোদিত ২৮.০ কোটি টাকার মধ্যে ২১.০ কোটি টাকা (৭৫%) ব্যয় হয়েছে, তবে বাস্তব কাজ ৩৯% সম্পন্ন।"
                affected = "ওয়ার্ড ২ ও ওয়ার্ড ১২ (পাবলিক ওয়ার্কস ডিপার্টমেন্ট)"
                related = "Project PRJ-2026-005, BudgetAllocation FY2025-2026"
                explanation = "যন্ত্রপাতি ক্রয়ে অগ্রিম অর্থ ছাড় হলেও সাইট প্রস্তুত না হওয়ায় স্থাপন বিলম্বিত হয়েছে।"
                confidence = "৯১% (বাজেট ও প্রকৌশল রেকর্ড)"
                next_steps = "স্টোরেজ ইয়ার্ডে মালামাল যাচাই এবং সাইট প্রস্তুতি সম্পন্ন করা।"
            else:
                answer = "Budget variance analysis flags Project PRJ-2026-005 with 75% financial expenditure disbursed against 39% verified physical progress."
                evidence = "৳21.0 Cr expended out of ৳28.0 Cr approved allocation (75%), while physical works stand at 39% (36 pp variance)."
                affected = "Ward 2 & Ward 12 (Public Works Department)"
                related = "Project PRJ-2026-005, Budget Record FY2025-2026"
                explanation = "Advance equipment payment recorded prior to site civil foundation and electrical tie-in completion."
                confidence = "91% (Financial & Engineering Ledger)"
                next_steps = "Conduct physical asset verification and align milestone disbursements."

            structured_text = (
                f"1. ANSWER:\n{answer}\n\n2. EVIDENCE:\n{evidence}\n\n3. AFFECTED AREA:\n{affected}\n\n"
                f"4. RELATED DATA:\n{related}\n\n5. POSSIBLE EXPLANATION:\n{explanation}\n\n"
                f"6. CONFIDENCE:\n{confidence}\n\n7. RECOMMENDED NEXT STEP:\n{next_steps}"
            )
            return GovernanceAssistantResponse(
                query=query,
                evidence_found=True,
                retrieved_evidence=evidence,
                interpretation=structured_text,
                recommendations=next_steps,
                citations=[
                    CitationItem(document_id="BDG-PRJ-005", document_name="Budget Variance Audit: PRJ-2026-005", page_number=1, section="Disbursement Variance", excerpt="Approved ৳28.0 Cr, Expended ৳21.0 Cr (75%), Physical Progress 39%", confidence=0.91, source_type="Financial Governance Ledger")
                ],
                uncertainty_level="Low",
                disclaimer=LEGAL_INFORMATION_DISCLAIMER,
                model_transparency=runtime_info,
            )

        else:
            if is_bn:
                answer = "ওয়ার্ড ১২ (মিরপুর দক্ষিণ ও কাফরুল) বর্তমানে সবচেয়ে সংবেদনশীল ওয়ার্ড, যেখানে সুশাসন সূচক ৬৭ এবং ৩টি সক্রিয় সংকেত রয়েছে।"
                evidence = "১২টি ওয়ার্ডের মাসিক কর্মক্ষমতা ও ১,৫০০ অভিযোগ রেকর্ড বিশ্লেষণ।"
                affected = "ওয়ার্ড ১২ (মিরপুর দক্ষিণ / কাফরুল)"
                related = "Health: 67, Complaints: +28%, Performance: -11%, Delayed Projects: 2"
                explanation = "উচ্চ জনঘনত্ব এবং প্রকল্প PRJ-2026-001 বিলম্বের যৌথ প্রভাব।"
                confidence = "৮৯% (ওয়ার্ড ডেটাসেট)"
                next_steps = "ওয়ার্ড ১২ এর জন্য অগ্রাধিকারমূলক পরিদর্শন শুরু করা।"
            else:
                answer = "Ward 12 exhibits the highest operational sensitivity across all twelve wards (Health 67, complaints +28%, performance -11%, 2 delayed projects, 3 active signals)."
                evidence = "Aggregated across Jun–Nov 2026 monthly logs and 1,500 citizen complaint records."
                affected = "Ward 12 (Mirpur South & Kafrul)"
                related = "Ward 12 Snapshot Analytics"
                explanation = "High residential density intersecting with compactor procurement delays under PROC-2026-041."
                confidence = "89% (Direct Database Aggregation)"
                next_steps = "Inspect Ward 12 in the Governance Twin and initiate remediation."

            structured_text = (
                f"1. ANSWER:\n{answer}\n\n2. EVIDENCE:\n{evidence}\n\n3. AFFECTED AREA:\n{affected}\n\n"
                f"4. RELATED DATA:\n{related}\n\n5. POSSIBLE EXPLANATION:\n{explanation}\n\n"
                f"6. CONFIDENCE:\n{confidence}\n\n7. RECOMMENDED NEXT STEP:\n{next_steps}"
            )
            return GovernanceAssistantResponse(
                query=query,
                evidence_found=True,
                retrieved_evidence=evidence,
                interpretation=structured_text,
                recommendations=next_steps,
                citations=[
                    CitationItem(document_id="WARD-12-SNAPSHOT", document_name="Ward 12 Municipal Service Dossier", page_number=1, section="Snapshot Analytics", excerpt="Health: 67, Complaints: +28%, Performance: -11%", confidence=0.89, source_type="Municipal Ward Register")
                ],
                uncertainty_level="Low",
                disclaimer=LEGAL_INFORMATION_DISCLAIMER,
                model_transparency=runtime_info,
            )

    # -------------------------------------------------------------
    # 2. Justice & Regulatory Evidence Intelligence (MCP + Hybrid RAG)
    # -------------------------------------------------------------
    has_inj, _ = RAGEngine.detect_prompt_injection(query)
    clean_query = RAGEngine.sanitize_untrusted_text(query)

    mcp_results: List[Dict[str, Any]] = []
    mcp_tool_used = None
    try:
        from app.mcp.client import JurisNovaMCPClient
        token = create_access_token(subject=user.id, extra_claims={"org_id": org.id})
        client = JurisNovaMCPClient(bearer_token=token)
        mcp_out = await client.call_tool(
            "search_legal_evidence",
            {
                "query": clean_query,
                "jurisdiction": payload.jurisdiction_filter or "All",
                "source_type": "all",
                "top_k": 5,
            },
        )
        if not mcp_out.get("error"):
            mcp_results = mcp_out.get("results", [])
            mcp_tool_used = "search_legal_evidence"
    except Exception:
        mcp_results = []

    if not mcp_results:
        raw_rag = RAGEngine.hybrid_search(
            db=db,
            query=clean_query,
            org_id=org.id,
            doc_ids=payload.document_filter,
            jurisdiction=payload.jurisdiction_filter,
            top_k=5,
            include_regulations=True,
        )
        mcp_results = [
            {
                "evidence_id": r["chunk_id"],
                "source_identity": r["document_id"],
                "document_title": r["document_name"],
                "section_or_article": r["section_title"],
                "page_number": r["page_number"],
                "jurisdiction": r["jurisdiction"],
                "source_authority_tier": r["source_authority_tier"],
                "retrieval_score": r["similarity_score"],
                "confidence": r["confidence_tier"],
                "verification_status": r["verification_status"],
                "retrieved_evidence": r["content"],
            }
            for r in raw_rag
        ]

    # Filter out low-relevance hits so insufficient evidence is honestly reported
    relevant = [r for r in mcp_results if r.get("retrieval_score", 0.0) >= 0.25]
    if not relevant:
        return GovernanceAssistantResponse(
            query=query,
            evidence_found=False,
            retrieved_evidence="No sufficient verified evidence was found in the authorized corpus for this query.",
            interpretation=(
                "1. ANSWER: Insufficient verified legal or policy evidence found.\n\n"
                "2. EVIDENCE: Hybrid search across indexed organizational policies and regulatory provisions returned no high-confidence matches.\n\n"
                "3. UNCERTAINTY: High — Insufficient Evidence.\n\n"
                "4. NEXT STEP: Upload relevant policy documents or refine jurisdiction filters before drawing conclusions."
            ),
            recommendations="Upload primary organizational policies or search another jurisdiction in the Regulatory Hub.",
            citations=[],
            uncertainty_level="High (Insufficient Evidence)",
            disclaimer=LEGAL_INFORMATION_DISCLAIMER,
            model_transparency=runtime_info,
            mcp_tool_used=mcp_tool_used,
        )

    citations: List[CitationItem] = []
    for r in relevant:
        citations.append(
            CitationItem(
                document_id=str(r.get("source_identity") or "corpus"),
                document_name=str(r.get("document_title") or "Authorized Source"),
                page_number=int(r.get("page_number") or 1),
                section=str(r.get("section_or_article") or "Section"),
                excerpt=str(r.get("retrieved_evidence") or "")[:260],
                confidence=float(r.get("retrieval_score") or 0.0),
                source_type=f"{r.get('source_authority_tier', 'source')} ({r.get('jurisdiction', 'Global')})",
            )
        )

    top = relevant[0]
    top_score = float(top.get("retrieval_score", 0.0))
    top_pct = int(round(top_score * 100))
    uncertainty = "Low" if top_score >= 0.65 else ("Moderate" if top_score >= 0.42 else "High")

    evidence_text = (
        f"[{top.get('source_authority_tier', 'source').upper()} | {top.get('jurisdiction', 'Global')}] "
        f"{top.get('document_title')} ({top.get('section_or_article')}, Page {top.get('page_number')}):\n"
        f"\"{top.get('retrieved_evidence', '')[:360]}\""
    )

    translation_notice = None
    if is_bn:
        # Check if any matching Bangla requirement exists
        reqs = db.query(Requirement).all()
        q_vec = EmbeddingService.generate_embedding(clean_query)
        best_req = max(
            reqs,
            key=lambda r: EmbeddingService.cosine_similarity(q_vec, EmbeddingService.generate_embedding(f"{r.title} {r.description}")),
            default=None,
        )
        bn_line = best_req.description_bn if (best_req and best_req.description_bn) else ""
        translation_notice = "Unofficial Bangla summary provided for accessibility; original English/statutory text remains authoritative."
        interp = (
            f"১. তথ্যসূত্রভিত্তিক উত্তর (Legal Information Only):\n"
            f"উদ্ধৃত উৎস '{top.get('document_title')}' ({top.get('section_or_article')}) অনুযায়ী প্রাসঙ্গিক বিধান পাওয়া গেছে।\n"
            f"{bn_line}\n\n"
            f"২. মূল প্রমাণ (Primary Excerpt):\n{evidence_text}\n\n"
            f"৩. অনিশ্চয়তা ও যাচাই (Confidence & Uncertainty):\n{top_pct}% retrieval score ({uncertainty} uncertainty). {translation_notice}"
        )
    else:
        interp = (
            f"1. EVIDENCE-GROUNDED LEGAL INFORMATION:\n"
            f"Top matching source is '{top.get('document_title')}' ({top.get('section_or_article')}, Jurisdiction: {top.get('jurisdiction')}, "
            f"Authority: {top.get('source_authority_tier')}).\n\n"
            f"2. PRIMARY EXCERPT:\n{evidence_text}\n\n"
            f"3. CALIBRATED CONFIDENCE & UNCERTAINTY:\n"
            f"Calibrated retrieval score: {top_pct}% ({top.get('confidence')} confidence tier, Uncertainty: {uncertainty}). "
            f"{'Adversarial prompt-injection patterns were detected and neutralized in the input. ' if has_inj else ''}"
            f"Inference mode: {runtime_info['inference_mode']} ({runtime_info['model']})."
        )

    return GovernanceAssistantResponse(
        query=query,
        evidence_found=True,
        retrieved_evidence=evidence_text,
        interpretation=interp,
        recommendations="Verify operational implementation logs alongside static policy text and route consequential determinations to an authorized compliance officer.",
        citations=citations,
        uncertainty_level=uncertainty,
        disclaimer=LEGAL_INFORMATION_DISCLAIMER,
        model_transparency=runtime_info,
        translation_notice=translation_notice,
        mcp_tool_used=mcp_tool_used,
    )
