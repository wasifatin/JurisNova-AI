import { apiFetch } from "./api";

export interface ReportTemplate {
  id: string;
  title: string;
  status: string;
  scope_jurisdiction: string;
  overall_score: number;
  assessment_summary?: string;
}

export async function fetchAuditPdf(report?: ReportTemplate) {
  const query = report ? "?assessment_id=" + encodeURIComponent(report.id) : "";
  const pdf = await apiFetch<Blob>("/audits/export/pdf" + query);
  if (!(pdf instanceof Blob) || (await pdf.slice(0, 5).text()) !== "%PDF-") {
    throw new Error("Invalid PDF returned");
  }
  return pdf;
}

export async function executeAuditPdfExport(
  onProgress: (index: number) => void,
  report?: ReportTemplate,
) {
  const pdf = await fetchAuditPdf(report);
  onProgress(1);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(pdf);
  a.download = "JurisNova_" + (report?.id ?? "latest") + ".pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
