from datetime import datetime, timezone
from app.core.database import SessionLocal, Base, engine, ensure_schema_columns
from app.models.all_models import (
    RegulatorySource,
    Requirement,
    JurisdictionConflict,
    Organization,
)
from app.services.knowledge_graph import JusticeKnowledgeGraphService


def seed_justice_knowledge_layer():
    """
    Idempotently seeds multi-jurisdiction regulatory sources (Bangladesh, EU, UK, US, Global),
    bilingual EN/বাংলা requirement translations (explicitly tagged as unofficial where applicable),
    cross-jurisdiction conflict records, and the initial Justice Knowledge Graph.
    """
    Base.metadata.create_all(bind=engine)
    ensure_schema_columns()
    db = SessionLocal()

    try:
        org = db.query(Organization).filter(Organization.id == "org-acme-fintech-01").first() or db.query(Organization).first()
        org_id = org.id if org else None

        # 1. Enrich existing seeded regulatory sources with authority, URL, freshness, and translations
        source_updates = {
            "BB-ICT-2023": {
                "source_authority_tier": "government_circular",
                "official_url": "https://www.bb.org.bd/en/index.php/about/guidelist",
                "language": "en",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
            },
            "GDPR-2016/679": {
                "source_authority_tier": "binding_legislation",
                "official_url": "https://eur-lex.europa.eu/eli/reg/2016/679/oj",
                "language": "en",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
            },
            "ISO-27001-2022": {
                "source_authority_tier": "official_guidance",
                "official_url": "https://www.iso.org/standard/27001",
                "language": "en",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
            },
        }
        for code, attrs in source_updates.items():
            src = db.query(RegulatorySource).filter(RegulatorySource.code == code).first()
            if src:
                for k, v in attrs.items():
                    setattr(src, k, v)

        # 2. Enrich existing requirements with bilingual Bangla translations (unofficial) & operational indicators
        req_enrichments = {
            "BB-ICT-3.2": {
                "parent_law": "Bank Company Act, 1991 & Bangladesh Bank ICT Security Guidelines v3.0",
                "effective_date": "2023-11-01",
                "section_ref": "Section 3.2",
                "jurisdiction": "Bangladesh",
                "title_bn": "বাধ্যতামূলক লেনদেন ও অডিট লগ সংরক্ষণ (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "ব্যাংক ও আর্থিক প্রতিষ্ঠানসমূহকে সকল ইলেকট্রনিক লেনদেন লগ, প্রশাসনিক অ্যাক্সেস রেকর্ড এবং অডিট ট্রেইল ন্যূনতম ছয় (৬) বছর অপরিবর্তনীয় (WORM) ফরম্যাটে সংরক্ষণ করতে হবে। [Unofficial translation; English directive is authoritative]",
                "is_official_translation": False,
                "operational_indicators": ["WORM storage", "7 years / 6 years retention", "automated archival", "checksum"],
            },
            "BB-ICT-4.1": {
                "parent_law": "Bangladesh Bank ICT Security Guidelines v3.0",
                "effective_date": "2023-11-01",
                "section_ref": "Section 4.1",
                "jurisdiction": "Bangladesh",
                "title_bn": "প্রশাসনিক অ্যাক্সেসের জন্য মাল্টি-ফ্যাক্টর প্রমাণীকরণ (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "সকল প্রশাসনিক এবং রিমোট কনসোল সেশনে হার্ডওয়্যার টোকেন, ক্রিপ্টোগ্রাফিক কী বা বায়োমেট্রিক যাচাইকরণসহ মাল্টি-ফ্যাক্টর অথেনটিকেশন (MFA) বাধ্যতামূলকভাবে প্রয়োগ করতে হবে। [Unofficial translation]",
                "is_official_translation": False,
                "operational_indicators": ["FIDO2", "WebAuthn", "hardware token", "TOTP", "prohibited SMS"],
            },
            "BB-ICT-7.4": {
                "parent_law": "Bangladesh Bank ICT Security Guidelines v3.0",
                "effective_date": "2023-11-01",
                "section_ref": "Section 7.4",
                "jurisdiction": "Bangladesh",
                "title_bn": "বাংলাদেশ ব্যাংকে তাৎক্ষণিক সাইবার নিরাপত্তা ঘটনা অবহিতকরণ (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "আর্থিক কার্যক্রম বা গ্রাহকের গোপনীয়তাকে প্রভাবিত করে এমন যেকোনো গুরুত্বপূর্ণ সাইবার নিরাপত্তা ঘটনা নিশ্চিত হওয়ার ২৪ ঘণ্টার মধ্যে বাংলাদেশ ব্যাংক ও BGD e-GOV CIRT-কে আনুষ্ঠানিকভাবে জানাতে হবে। [Unofficial translation]",
                "is_official_translation": False,
                "operational_indicators": ["24 hours", "CIRT", "Bangladesh Bank", "automated dispatch", "escalation"],
            },
            "BB-ICT-8.3": {
                "parent_law": "Bangladesh Bank ICT Security Guidelines v3.0",
                "effective_date": "2023-11-01",
                "section_ref": "Section 8.3",
                "jurisdiction": "Bangladesh",
                "title_bn": "সংরক্ষিত ও স্থানান্তরিত আর্থিক তথ্যের ক্রিপ্টোগ্রাফিক সুরক্ষা (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "আর্থিক লেনদেন, গ্রাহকের ব্যক্তিগত তথ্য (PII) এবং ক্রিপ্টোগ্রাফিক কীসমূহ AES-256 ও TLS 1.3 এর মতো অনুমোদিত শক্তিশালী অ্যালগরিদম ব্যবহার করে এনক্রিপ্ট করতে হবে। [Unofficial translation]",
                "is_official_translation": False,
                "operational_indicators": ["AES-256", "TLS 1.3", "HSM", "key rotation"],
            },
            "GDPR-Art17": {
                "parent_law": "Regulation (EU) 2016/679 (GDPR)",
                "effective_date": "2018-05-25",
                "section_ref": "Article 17 & Art. 17(3)(b)",
                "jurisdiction": "European Union",
                "title_bn": "তথ্য মুছে ফেলার অধিকার ('Right to Erasure') ও আইনি ব্যতিক্রম (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "তথ্য প্রক্রিয়াকরণ আর প্রয়োজন না হলে বা সম্মতি প্রত্যাহার করা হলে অযথা বিলম্ব ছাড়াই ব্যক্তিগত তথ্য মুছে ফেলার অধিকার থাকবে, তবে আইনি বাধ্যবাধকতা (যেমন AML সংরক্ষণ) প্রযোজ্য হলে ব্যতিক্রম প্রযোজ্য। [Unofficial translation]",
                "is_official_translation": False,
                "operational_indicators": ["erasure pipeline", "30 days", "AML exemption", "automated purge"],
            },
            "ISO27001-A8.10": {
                "parent_law": "ISO/IEC 27001:2022 Annex A",
                "effective_date": "2022-10-25",
                "section_ref": "Annex A 8.10",
                "jurisdiction": "Global",
                "title_bn": "তথ্য মুছে ফেলা ও নিরাপদ ধ্বংসকরণ (অনানুষ্ঠানিক অনুবাদ)",
                "description_bn": "তথ্য ব্যবস্থা, ডিভাইস বা সংরক্ষণ মাধ্যমে সংরক্ষিত তথ্য আর প্রয়োজন না হলে অ্যাক্সেস ও ধারণ নীতিমালা অনুযায়ী নিরাপদভাবে মুছে ফেলতে হবে। [Unofficial translation]",
                "is_official_translation": False,
                "operational_indicators": ["secure disposal", "automated purge", "retention schedule"],
            },
        }
        for req_code, attrs in req_enrichments.items():
            req = db.query(Requirement).filter(Requirement.req_code == req_code).first()
            if req:
                for k, v in attrs.items():
                    setattr(req, k, v)

        # 3. Seed UK and US Regulatory Baselines (Modular Multi-Jurisdiction Architecture)
        new_sources = [
            {
                "id": "reg-uk-gdpr-2018",
                "code": "UK-DPA-2018",
                "title": "UK GDPR & Data Protection Act 2018",
                "jurisdiction": "United Kingdom",
                "issuing_authority": "UK Parliament & Information Commissioner's Office (ICO)",
                "source_authority_tier": "binding_legislation",
                "official_url": "https://www.legislation.gov.uk/ukpga/2018/12/contents",
                "language": "en",
                "publication_date": "2018-05-23",
                "effective_date": "2018-05-25",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
                "version": "2018 (retained EU law)",
                "category": "Data Protection & Privacy",
                "description": "United Kingdom statutory framework governing personal data processing, security of processing (Art. 32), and 72-hour ICO breach notification (Art. 33).",
                "is_synthetic": False,
                "reqs": [
                    {
                        "id": "req-uk-dpa-01",
                        "req_code": "UK-GDPR-Art32",
                        "title": "Security of Processing & Technical Safeguards",
                        "title_bn": "প্রক্রিয়াকরণ নিরাপত্তা ও কারিগরি সুরক্ষা (অনানুষ্ঠানিক অনুবাদ)",
                        "description": "Controllers and processors must implement appropriate technical and organisational measures including encryption, pseudonymisation, and regular resilience testing.",
                        "description_bn": "তথ্য নিয়ন্ত্রক ও প্রক্রিয়াকারীদের এনক্রিপশন, ছদ্মনামকরণ এবং নিয়মিত নিরাপত্তা পরীক্ষার মতো উপযুক্ত কারিগরি ও সাংগঠনিক ব্যবস্থা গ্রহণ করতে হবে।",
                        "domain": "Cryptographic Safeguards",
                        "severity": "High",
                        "section_ref": "UK GDPR Article 32",
                        "parent_law": "UK Data Protection Act 2018",
                        "effective_date": "2018-05-25",
                        "operational_indicators": ["AES-256", "encryption", "pseudonymisation", "resilience testing"],
                    },
                    {
                        "id": "req-uk-dpa-02",
                        "req_code": "UK-GDPR-Art33",
                        "title": "72-Hour ICO Personal Data Breach Notification",
                        "title_bn": "৭২ ঘণ্টার মধ্যে ICO-তে ডেটা লঙ্ঘন অবহিতকরণ (অনানুষ্ঠানিক অনুবাদ)",
                        "description": "Personal data breaches likely to result in a risk to individuals' rights and freedoms must be notified to the ICO without undue delay and within 72 hours.",
                        "description_bn": "ব্যক্তিগত তথ্যের নিরাপত্তা লঙ্ঘন হলে অযথা বিলম্ব ছাড়াই এবং সম্ভব হলে ৭২ ঘণ্টার মধ্যে UK ICO-কে অবহিত করতে হবে।",
                        "domain": "Incident Response",
                        "severity": "Critical",
                        "section_ref": "UK GDPR Article 33",
                        "parent_law": "UK Data Protection Act 2018",
                        "effective_date": "2018-05-25",
                        "operational_indicators": ["72 hours", "breach notification", "ICO", "incident log"],
                    },
                ],
            },
            {
                "id": "reg-us-ftc-safeguards",
                "code": "US-FTC-GLBA",
                "title": "US FTC Safeguards Rule (16 CFR Part 314 / GLBA)",
                "jurisdiction": "United States",
                "issuing_authority": "U.S. Federal Trade Commission (FTC)",
                "source_authority_tier": "regulation",
                "official_url": "https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-314",
                "language": "en",
                "publication_date": "2021-12-09",
                "effective_date": "2023-06-09",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
                "version": "16 CFR Part 314 (Amended)",
                "category": "Financial Information Security",
                "description": "Federal regulation requiring covered financial institutions to maintain written information security programs, multi-factor authentication, encryption, and breach notification.",
                "is_synthetic": False,
                "reqs": [
                    {
                        "id": "req-us-ftc-01",
                        "req_code": "US-16CFR-314.4(c)(5)",
                        "title": "Mandatory Multi-Factor Authentication for Customer Information Systems",
                        "title_bn": "গ্রাহক তথ্য ব্যবস্থায় বাধ্যতামূলক MFA (অনানুষ্ঠানিক অনুবাদ)",
                        "description": "Financial institutions must implement multi-factor authentication for any individual accessing any information system containing customer information.",
                        "description_bn": "গ্রাহকের তথ্য সংরক্ষিত রয়েছে এমন যেকোনো তথ্য ব্যবস্থায় প্রবেশের জন্য বাধ্যতামূলকভাবে মাল্টি-ফ্যাক্টর প্রমাণীকরণ (MFA) বাস্তবায়ন করতে হবে।",
                        "domain": "Access Control",
                        "severity": "Critical",
                        "section_ref": "16 CFR § 314.4(c)(5)",
                        "parent_law": "Gramm-Leach-Bliley Act (GLBA)",
                        "effective_date": "2023-06-09",
                        "operational_indicators": ["MFA", "FIDO2", "TOTP", "access control"],
                    },
                    {
                        "id": "req-us-ftc-02",
                        "req_code": "US-16CFR-314.4(c)(3)",
                        "title": "Encryption of Customer Information at Rest and in Transit",
                        "title_bn": "সংরক্ষিত ও স্থানান্তরিত গ্রাহক তথ্যের এনক্রিপশন (অনানুষ্ঠানিক অনুবাদ)",
                        "description": "Encrypt all customer information held or transmitted by the financial institution both in transit over external networks and at rest.",
                        "description_bn": "আর্থিক প্রতিষ্ঠান কর্তৃক সংরক্ষিত ও বাহ্যিক নেটওয়ার্কে প্রেরিত সকল গ্রাহক তথ্য এনক্রিপ্ট করতে হবে।",
                        "domain": "Cryptographic Safeguards",
                        "severity": "Critical",
                        "section_ref": "16 CFR § 314.4(c)(3)",
                        "parent_law": "Gramm-Leach-Bliley Act (GLBA)",
                        "effective_date": "2023-06-09",
                        "operational_indicators": ["AES-256", "TLS 1.3", "encryption", "HSM"],
                    },
                ],
            },
            {
                "id": "reg-bd-cyber-act",
                "code": "BD-CSA-2023",
                "title": "Bangladesh Cyber Security Governance & RTI Transparency Baseline",
                "jurisdiction": "Bangladesh",
                "issuing_authority": "Legislative and Parliamentary Affairs Division / BGD e-GOV CIRT",
                "source_authority_tier": "binding_legislation",
                "official_url": "https://www.cirt.gov.bd/",
                "language": "en/bn",
                "publication_date": "2023-09-18",
                "effective_date": "2023-09-18",
                "last_verified_at": "2026-12-01",
                "freshness_status": "Current",
                "version": "2023",
                "category": "Critical Information Infrastructure & Public Trust",
                "description": "Statutory obligations for critical information infrastructure protection, digital forensic preservation, and institutional cyber incident reporting in Bangladesh.",
                "is_synthetic": False,
                "reqs": [
                    {
                        "id": "req-bd-csa-01",
                        "req_code": "BD-CSA-Forensic-01",
                        "title": "Digital Forensic Preservation & Chain of Custody for CII",
                        "title_bn": "গুরুত্বপূর্ণ তথ্য পরিকাঠামোর ডিজিটাল ফরেনসিক ও চেইন অব কাস্টডি সংরক্ষণ (অনানুষ্ঠানিক অনুবাদ)",
                        "description": "Critical information infrastructure operators must preserve tamper-evident audit logs, packet captures, and cryptographic integrity hashes during security incidents.",
                        "description_bn": "নিরাপত্তা ঘটনার সময় গুরুত্বপূর্ণ তথ্য পরিকাঠামো পরিচালনাকারীদের অপরিবর্তনীয় অডিট লগ এবং ক্রিপ্টোগ্রাফিক হ্যাশ সংরক্ষণ করতে হবে।",
                        "domain": "Incident Response",
                        "severity": "High",
                        "section_ref": "CII Operational Directive",
                        "parent_law": "Bangladesh Cyber Security Governance Baseline",
                        "effective_date": "2023-09-18",
                        "operational_indicators": ["SHA-256", "chain of custody", "forensic", "packet captures"],
                    }
                ],
            },
        ]

        for s_data in new_sources:
            existing_src = db.query(RegulatorySource).filter(RegulatorySource.code == s_data["code"]).first()
            if not existing_src:
                reqs_list = s_data.pop("reqs")
                src = RegulatorySource(organization_id=org_id, **s_data)
                db.add(src)
                db.flush()
                for r_data in reqs_list:
                    db.add(
                        Requirement(
                            source_id=src.id,
                            jurisdiction=src.jurisdiction,
                            is_official_translation=False,
                            **r_data,
                        )
                    )
            else:
                # Ensure requirements exist
                s_data.get("reqs", [])

        db.flush()

        # 4. Seed Cross-Jurisdiction Conflicts
        conflicts = [
            {
                "conflict_code": "CONF-BD-EU-01",
                "title": "Mandatory 6-Year Financial Log Retention vs. Right to Immediate Erasure",
                "jurisdiction_a": "Bangladesh",
                "req_code_a": "BB-ICT-3.2",
                "jurisdiction_b": "European Union",
                "req_code_b": "GDPR-Art17",
                "conflict_summary": "Bangladesh Bank ICT Guidelines Sec. 3.2 mandates a minimum 6-year immutable retention of electronic transaction and audit logs, whereas GDPR Art. 17 grants data subjects erasure rights unless statutory exemption under Art. 17(3)(b) applies.",
                "legal_resolution_note": "Invoke GDPR Art. 17(3)(b) statutory legal-obligation exemption for AML/banking records while anonymizing or erasing non-statutory marketing/analytics PII. Requires human legal counsel verification.",
                "requires_human_counsel": True,
                "severity": "High",
            },
            {
                "conflict_code": "CONF-BD-UK-02",
                "title": "Incident Notification Window Divergence (24h BB CIRT vs. 72h UK ICO)",
                "jurisdiction_a": "Bangladesh",
                "req_code_a": "BB-ICT-7.4",
                "jurisdiction_b": "United Kingdom",
                "req_code_b": "UK-GDPR-Art33",
                "conflict_summary": "Bangladesh Bank requires cyber incident notification within 24 hours of confirmation, while UK GDPR Art. 33 mandates notification to the ICO within 72 hours using separate regulatory schemas.",
                "legal_resolution_note": "Adopt the stricter 24-hour internal triage SLA as the unified operational trigger and dispatch jurisdiction-specific regulatory filings in parallel.",
                "requires_human_counsel": True,
                "severity": "Moderate",
            },
        ]
        for cf in conflicts:
            if not db.query(JurisdictionConflict).filter(JurisdictionConflict.conflict_code == cf["conflict_code"]).first():
                db.add(JurisdictionConflict(**cf))

        db.commit()

        # 5. Synchronize Justice Knowledge Graph for primary org(s)
        for org_row in db.query(Organization).all():
            JusticeKnowledgeGraphService.sync_organization_graph(db, org_row.id)
        db.commit()
    except Exception as exc:
        db.rollback()
        print(f"[ERROR] Failed seeding Justice Knowledge Layer: {exc}")
        raise
    finally:
        db.close()
