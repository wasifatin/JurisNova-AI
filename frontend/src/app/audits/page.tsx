"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import { useEffect, useState } from "react";
import AuditScannerModal from "@/components/AuditScannerModal";
import AuditReportPreviewModal from "@/components/AuditReportPreviewModal";
import AuditLogDetailModal from "@/components/AuditLogDetailModal";
import { executeAuditPdfExport, ReportTemplate } from "@/lib/exportAuditPdf";
import { apiFetch } from "@/lib/api";
import {
  ShieldAlert,
  ShieldCheck,
  Download,
  FileText,
  CheckCircle2,
  Sparkles,
  Eye,
  Search,
} from "lucide-react";

export default function AuditsPage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [logs, setLogs] = useState<C.AuditLog[]>([]);
  const [reports, setReports] = useState<ReportTemplate[]>([]);
  const [isScanningExport, setIsScanningExport] = useState(false);
  const [scanStepIndex, setScanStepIndex] = useState(0);

  // Modals
  const [previewReport, setPreviewReport] = useState<ReportTemplate | null>(null);
  const [selectedLog, setSelectedLog] = useState<C.AuditLog | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [hasNext, setHasNext] = useState(false);

  useEffect(() => {
    apiFetch<ReportTemplate[]>("/compliance/assessments")
      .then(setReports)
      .catch(() => setReports([]));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    setLogs([]);
    setHasNext(false);
    const params = new URLSearchParams({ limit: "51", offset: String(page * 50) });
    if (group) params.set("group", group);
    apiFetch<C.AuditLog[]>("/audits/logs?" + params)
      .then((data) => {
        if (!active) return;
        setLogs(data.slice(0, 50));
        setHasNext(data.length > 50);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [group, page, refresh]);

  const changePage = (index: number) => {
    setPage(index);
    setActionFilter("ALL");
    setSearchQuery("");
  };

  const handleDownloadReport = async (report?: ReportTemplate) => {
    setIsScanningExport(true);
    setScanStepIndex(0);
    try {
      await executeAuditPdfExport((stepIndex) => setScanStepIndex(stepIndex), report);
    } catch (err) {
      alert("PDF download failed: " + (err instanceof Error ? err.message : ""));
    } finally {
      setTimeout(() => {
        setIsScanningExport(false);
      }, 600);
    }
  };

  const formatLogDetails = (details: unknown): string => {
    if (!details) return "";
    if (typeof details === "string") {
      try {
        const parsed = JSON.parse(details);
        if (typeof parsed === "object" && parsed !== null) {
          details = parsed;
        } else {
          return String(details);
        }
      } catch {
        return String(details);
      }
    }
    if (typeof details === "object" && details !== null) {
      try {
        return Object.entries(details)
          .map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
          .join(" • ");
      } catch {
        return "[Event Metadata]";
      }
    }
    return String(details);
  };

  const filteredLogs = logs.filter((log) => {
    const matchesAction = actionFilter === "ALL" || log.action === actionFilter;
    const q = searchQuery.trim().toLowerCase();
    const detailsStr = formatLogDetails(log.details).toLowerCase();
    const matchesSearch =
      (log.action || "").toLowerCase().includes(q) ||
      (log.user_email || "").toLowerCase().includes(q) ||
      (log.resource_type || "").toLowerCase().includes(q) ||
      (log.resource_id || "").toLowerCase().includes(q) ||
      (log.ip_address || "").toLowerCase().includes(q) ||
      detailsStr.includes(q);
    return matchesAction && matchesSearch;
  });

  return (
    <>
      {/* Scanning Modal */}
      <AuditScannerModal isOpen={isScanningExport} currentStepIndex={scanStepIndex} />

      {/* Report Preview Modal */}
      <AuditReportPreviewModal
        report={previewReport}
        isOpen={Boolean(previewReport)}
        onClose={() => setPreviewReport(null)}
        onDownload={(rep) => {
          setPreviewReport(null);
          handleDownloadReport(rep);
        }}
      />

      {/* Log Detail Modal */}
      <AuditLogDetailModal
        log={selectedLog}
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
      />

      <>
        <div className="space-y-8 max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                  {bn ? "নিরীক্ষার ইতিহাস ও প্রতিবেদন" : "Audit history and reports"}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-forest/20 text-brand-mint border border-brand-mint/20 font-mono">
                  {ui("ASSESSMENTS")}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {bn
                  ? "সংরক্ষিত কার্যক্রম দেখুন অথবা মূল্যায়ন প্রতিবেদন ডাউনলোড করুন।"
                  : "View recorded activity or export an individual assessment."}
              </p>
            </div>

            <button
              onClick={() => handleDownloadReport()}
              disabled={isScanningExport}
              className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all self-start sm:self-auto disabled:opacity-60 btn-hard-turkey"
            >
              <Download className="w-4 h-4" />
              <span>
                {isScanningExport
                  ? "Preparing PDF…"
                  : bn
                    ? "সর্বশেষ মূল্যায়ন ডাউনলোড করুন"
                    : "Export latest assessment"}
              </span>
            </button>
          </div>

          {/* SECTION 1: PDF Reports & Formal Dossiers */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-2">
                  <FileText className="w-4 h-4 text-brand-bright" />
                  <span>{bn ? "মূল্যায়ন প্রতিবেদন" : "Assessment reports"}</span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {ui("Executive dossiers for central bank examination, external audits and board review.")}
                </p>
              </div>

              <span className="text-xs font-mono font-bold text-brand-mint bg-[var(--bg-card)] px-3 py-1 rounded-lg border border-[var(--border-color)]">
                {reports.length} {ui("Assessments")}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-brand-mint/40 transition-all space-y-4 hemla-card flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-brand-forest/20 text-brand-mint border border-brand-mint/20">
                        {ui("Assessment")}
                      </span>
                      <span className="text-[10px] font-mono text-brand-bright font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <InterfaceLabel value={rep.status} />
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[var(--text-primary)] leading-snug">{rep.title}</h3>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {rep.assessment_summary}
                    </p>

                    <div className="pt-2 border-t border-[var(--border-color)] flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                      <span>{rep.scope_jurisdiction}</span>
                      <span>{rep.overall_score}%</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-color)] flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => setPreviewReport(rep)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)]/80 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-brand-mint/30"
                    >
                      <Eye className="w-3.5 h-3.5 text-brand-mint" />
                      <span>{bn ? "প্রতিবেদন দেখুন" : "Preview Dossier"}</span>
                    </button>

                    <button
                      onClick={() => handleDownloadReport(rep)}
                      disabled={isScanningExport}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg text-xs font-bold shadow-glow-sm hover:opacity-95 transition-all btn-hard-turkey"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{ui("Download PDF")}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 2: Immutable System Audit Trail */}
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-mint" />
                  <span>
                    {ui("System Audit Trail (")}
                    {filteredLogs.length})
                  </span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {ui("Search recorded activity by actor, action, or resource.")}
                </p>
              </div>

              <span className="text-[10px] font-mono text-[var(--text-secondary)] flex items-center gap-1.5 bg-[var(--bg-elevated)] px-2.5 py-1 rounded-lg border border-[var(--border-color)]">
                <Sparkles className="w-3.5 h-3.5 text-brand-mint" />
                <span>
                  {logs.length} {ui("records")}
                </span>
              </span>
            </div>

            {/* Filters & Search */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1">
                {[
                  ["", bn ? "সব" : "All"],
                  ["access", bn ? "অ্যাকাউন্ট অ্যাক্সেস" : "Account access"],
                  ["integrity", bn ? "অখণ্ডতা" : "Integrity"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    aria-pressed={group === key}
                    onClick={() => {
                      setGroup(key);
                      changePage(0);
                    }}
                    className="px-3 py-2 rounded-lg text-xs whitespace-nowrap border border-[var(--border-color)] aria-pressed:bg-brand-emerald aria-pressed:text-dark-bg"
                  >
                    {label}
                  </button>
                ))}
                <button
                  className="text-xs px-2 underline"
                  onClick={() => {
                    changePage(0);
                    setRefresh((n) => n + 1);
                  }}
                >
                  {bn ? "আবার লোড করুন" : "Refresh"}
                </button>
              </div>
              <div className="min-w-0 w-full sm:w-52">
                <select
                  className="w-full text-xs rounded-lg p-2 bg-[var(--bg-elevated)]"
                  aria-label={bn ? "এই পাতার কার্যক্রম" : "Action on this page"}
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                >
                  <option value="ALL">{bn ? "এই পাতার সব কার্যক্রম" : "All actions on this page"}</option>
                  {Array.from(new Set(logs.map((log) => log.action)))
                    .sort()
                    .map((action) => (
                      <option key={action}>{action}</option>
                    ))}
                </select>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={bn ? "এই পাতায় খুঁজুন" : "Search this page"}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
                />
              </div>
            </div>

            {/* Audit Log Cards */}
            <div className="space-y-3">
              <div role="status" className="text-sm">
                {loading
                  ? bn
                    ? "লোড হচ্ছে…"
                    : "Loading…"
                  : loadError
                    ? bn
                      ? "লগ লোড হয়নি। আবার লোড করুন।"
                      : "Could not load activity. Select Refresh to retry."
                    : !filteredLogs.length
                      ? bn
                        ? "এই পাতায় কোনো রেকর্ড মেলেনি।"
                        : "No matching records on this page."
                      : null}
              </div>
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-brand-mint/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hemla-card cursor-pointer transition-all"
                  title={ui("Inspect audit record")}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 w-full sm:w-auto">
                    <div className="w-7 h-7 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center shrink-0">
                      {log.action.endsWith("_FAILED") ? (
                        <ShieldAlert className="w-4 h-4 text-red-500" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-brand-bright" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-brand-bright text-[11px]">
                          {log.action}
                        </span>
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {ui("on")} {log.resource_type}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-brand-forest/30 text-brand-mint border border-brand-mint/20 font-mono">
                          {ui("ID:")} {log.id}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {ui("Actor:")}{" "}
                        <span className="text-[var(--text-primary)] font-medium">
                          {log.user_email || (bn ? "পরিচয় অপ্রকাশিত" : "Undisclosed")}
                        </span>{" "}
                        {ui("• IP:")} {log.ip_address}
                      </p>
                      {log.details && (
                        <p className="text-[10px] text-[var(--text-secondary)]/80 italic mt-0.5 font-mono line-clamp-1">
                          {log.details.expected_demo_edit === true
                            ? bn
                              ? "ডেমোর জন্য ইচ্ছাকৃত পরিবর্তন · "
                              : "Expected demo mismatch · "
                            : null}
                          {formatLogDetails(log.details)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                    <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                    <span className="text-[10px] text-brand-mint font-semibold flex items-center gap-1 hover:underline">
                      <span>{ui("Inspect")}</span>
                      <Eye className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
              {(page > 0 || hasNext) && (
                <div className="flex justify-between text-xs">
                  <button
                    disabled={loading || !page}
                    className="disabled:opacity-40"
                    onClick={() => changePage(page - 1)}
                  >
                    {bn ? "আগের পাতা" : "Previous"}
                  </button>
                  <span>
                    {bn ? "পাতা" : "Page"} {page + 1}
                  </span>
                  <button
                    disabled={loading || !hasNext}
                    className="disabled:opacity-40"
                    onClick={() => changePage(page + 1)}
                  >
                    {bn ? "পরের পাতা" : "Next"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    </>
  );
}
