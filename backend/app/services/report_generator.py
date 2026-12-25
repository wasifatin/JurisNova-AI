import io
from datetime import datetime, timezone
from html import escape
from typing import List, Dict, Any, Optional
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, KeepTogether
)

class ReportGenerator:
    """
    Generates enterprise-grade PDF compliance assessment and audit reports.
    """

    @classmethod
    def generate_compliance_pdf(
        cls,
        organization_name: str,
        assessment_title: str,
        scope_jurisdiction: str,
        overall_score: float,
        findings: List[Dict[str, Any]],
        risks: List[Dict[str, Any]],
        remediations: List[Dict[str, Any]],
        reviewer_name: Optional[str] = None,
        assessment_id: Optional[str] = None,
        demo: bool = False,
    ) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()
        
        # Custom Brand Styles (Green To Heart & Emerald Palette)
        title_style = ParagraphStyle(
            'BrandTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=22,
            leading=26,
            textColor=colors.HexColor('#00875F')
        )
        subtitle_style = ParagraphStyle(
            'BrandSubtitle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=11,
            leading=15,
            textColor=colors.HexColor('#617267')
        )
        section_style = ParagraphStyle(
            'BrandSection',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=14,
            leading=18,
            textColor=colors.HexColor('#0A1D16'),
            spaceBefore=12,
            spaceAfter=6
        )
        body_style = ParagraphStyle(
            'BrandBody',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            leading=13,
            textColor=colors.HexColor('#13251B')
        )
        disclaimer_style = ParagraphStyle(
            'BrandDisclaimer',
            parent=styles['Normal'],
            fontName='Helvetica-Oblique',
            fontSize=8,
            leading=11,
            textColor=colors.HexColor('#778877')
        )

        elements = []

        # 1. Header Banner
        elements.append(Paragraph("JURISNOVA AI — GOVERNANCE INTELLIGENCE", title_style))
        elements.append(Paragraph(
            f"Compliance Audit & Risk Assessment Report | Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            subtitle_style
        ))
        elements.append(Spacer(1, 10))
        elements.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#00D765'), spaceAfter=15))

        # 2. Executive Metadata Box
        meta_data = [
            [
                Paragraph("<b>Organization:</b>", body_style),
                Paragraph(escape(organization_name), body_style),
                Paragraph("<b>Audit Scope:</b>", body_style),
                Paragraph(escape(scope_jurisdiction), body_style)
            ],
            [
                Paragraph("<b>Assessment Title:</b>", body_style),
                Paragraph(escape(assessment_title), body_style),
                Paragraph("<b>Overall Compliance:</b>", body_style),
                Paragraph(f"<b>{overall_score}% Compliant</b>", body_style)
            ],
            [
                Paragraph("<b>Total Findings:</b>", body_style),
                Paragraph(str(len(findings)), body_style),
                Paragraph("<b>Data source:</b>", body_style),
                Paragraph("DEMO - synthetic records" if demo else "Saved assessment", body_style)
            ]
        ]
        meta_table = Table(meta_data, colWidths=[100, 160, 100, 170])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F5FAF6')),
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#DFEAE1')),
            ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#DFEAE1')),
            ('TOPPADDING', (0,0), (-1,-1), 6),
            ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ]))
        elements.append(meta_table)
        elements.append(Spacer(1, 15))

        # 3. Compliance Findings Table
        elements.append(Paragraph("1. Regulatory Gap Analysis & Findings", section_style))
        
        table_rows = [
            [
                Paragraph("<b>Requirement Code</b>", body_style),
                Paragraph("<b>Finding Explanation & Evidence</b>", body_style),
                Paragraph("<b>Status</b>", body_style),
                Paragraph("<b>Impact</b>", body_style),
                Paragraph("<b>Verification</b>", body_style)
            ]
        ]

        for f in findings:
            req_code = f.get("req_code", "N/A")
            expl = f.get("explanation", "")
            status = f.get("status", "Unknown")
            impact = f.get("impact", "Medium")
            verif = f.get("verification_status", "Unknown")

            table_rows.append([
                Paragraph(f"<b>{req_code}</b>", body_style),
                Paragraph(escape(expl), body_style),
                Paragraph(status, body_style),
                Paragraph(impact, body_style),
                Paragraph(verif, body_style)
            ])

        findings_table = Table(table_rows, repeatRows=1, splitInRow=1, colWidths=[80, 240, 75, 65, 70])
        findings_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#10251C')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.HexColor('#86FAAF')),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#DFEAE1')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ]))
        elements.append(findings_table)
        elements.append(Spacer(1, 15))

        # 4. Risk Assessment & Heatmap Summary
        elements.append(Paragraph("2. Operational Risk Classifications", section_style))
        risk_rows = [
            [
                Paragraph("<b>Risk Title</b>", body_style),
                Paragraph("<b>Category</b>", body_style),
                Paragraph("<b>Likelihood</b>", body_style),
                Paragraph("<b>Impact</b>", body_style),
                Paragraph("<b>Risk Score</b>", body_style),
                Paragraph("<b>Severity</b>", body_style)
            ]
        ]
        for r in risks:
            risk_rows.append([
                Paragraph(escape(r.get("title") or "Risk"), body_style),
                Paragraph(r.get("category", "Operational"), body_style),
                Paragraph(str(r.get("likelihood", 3)), body_style),
                Paragraph(str(r.get("impact", 3)), body_style),
                Paragraph(f"<b>{r.get('risk_score', '—')} / 25</b>", body_style),
                Paragraph(r.get("severity", "Moderate"), body_style)
            ])
        risk_table = Table(risk_rows, repeatRows=1, colWidths=[160, 110, 60, 60, 70, 70])
        risk_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0A1D16')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.HexColor('#30ED7B')),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#DFEAE1')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ]))
        elements.append(risk_table)
        elements.append(Spacer(1, 15))

        # 5. Remediation Plan & Human Approval Sign-off
        elements.append(Paragraph("3. Remediation Action Plan & Verification", section_style))
        rem_rows = [
            [
                Paragraph("<b>Action Task</b>", body_style),
                Paragraph("<b>Assigned Team</b>", body_style),
                Paragraph("<b>Priority</b>", body_style),
                Paragraph("<b>Due Date</b>", body_style),
                Paragraph("<b>Status</b>", body_style)
            ]
        ]
        for rem in remediations:
            rem_rows.append([
                Paragraph(escape(rem.get("title") or "Remediation Task"), body_style),
                Paragraph(escape(rem.get("assigned_to") or "Unassigned"), body_style),
                Paragraph(rem.get("priority", "High"), body_style),
                Paragraph(escape(rem.get("due_date") or "Unspecified"), body_style),
                Paragraph(rem.get("status", "Proposed Action"), body_style)
            ])
        rem_table = Table(rem_rows, repeatRows=1, colWidths=[180, 120, 70, 80, 80])
        rem_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#07140F')),
            ('TEXTCOLOR', (0,0), (-1,0), colors.HexColor('#00D765')),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#DFEAE1')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ]))
        elements.append(rem_table)
        elements.append(Spacer(1, 20))

        approved = sum(f.get("human_review_status") == "Approved" for f in findings)
        sign_block = [[
            Paragraph(f"<b>Exported by:</b> {escape(reviewer_name or 'Unspecified')}", body_style),
            Paragraph(f"<b>Findings approved:</b> {approved} of {len(findings)}", body_style)
        ], [
            Paragraph(f"<b>Assessment:</b> {escape(assessment_id or 'Unspecified')}", body_style),
            Paragraph("DEMO - may contain synthetic data" if demo else "Decision support only", body_style)
        ]]
        sign_table = Table(sign_block, colWidths=[265, 265])
        sign_table.setStyle(TableStyle([
            ('BOX', (0,0), (-1,-1), 1, colors.HexColor('#00B369')),
            ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F5FAF6')),
            ('TOPPADDING', (0,0), (-1,-1), 8),
            ('BOTTOMPADDING', (0,0), (-1,-1), 8),
        ]))
        elements.append(KeepTogether([
            sign_table,
            Spacer(1, 15),
            Paragraph(
                "DISCLAIMER: JurisNova AI provides evidence-first governance intelligence and compliance decision-support. "
                "AI-assisted assessments must be validated by licensed legal and compliance officers before regulatory filings. "
                "AI Builders World Congress 2026 GovernanceIQ Submission.",
                disclaimer_style
            )
        ]))

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()
