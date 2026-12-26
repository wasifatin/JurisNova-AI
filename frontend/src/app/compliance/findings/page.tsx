"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import { useEffect, useState } from "react";
import FindingReview from "@/components/FindingReview";
import { apiFetch } from "@/lib/api";
import { FileText, Search } from "lucide-react";

export default function FindingsRegisterPage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [findings, setFindings] = useState<C.ComplianceFinding[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);

  const loadFindings = async () => {
    try {
      const data = await apiFetch<C.ComplianceFinding[]>("/compliance/findings");
      if (Array.isArray(data)) {
        setFindings(data);
      }
    } catch {
      return;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFindings();
  }, []);

  const filtered = findings.filter((f) => {
    const matchesStatus = filterStatus === "ALL" || f.status === filterStatus;
    const matchesSearch =
      (f.requirement?.title || "").toLowerCase().includes(search.toLowerCase()) ||
      (f.requirement?.req_code || "").toLowerCase().includes(search.toLowerCase()) ||
      (f.explanation || "").toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch && (!pendingOnly || f.human_review_status === "Pending");
  });

  return (
    <>
      {loading && <p role="status">Loading… / লোড হচ্ছে…</p>}
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {bn ? "যাচাইয়ের ফলাফল" : "Compliance findings"}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui("Audit-Ready Findings Register with Primary Document Citations & Human Review Sign-Off.")}
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/20 self-start sm:self-auto font-mono">
            {findings.length} {ui("Findings")}
          </span>
        </div>

        <div className="text-sm space-y-2 text-[var(--text-secondary)]">
          <p>
            {bn
              ? "আস্থা মানটি লেখার মিল নির্দেশ করে। উদ্ধৃতি মিললেও বাস্তব প্রয়োগ নিশ্চিত হয় না।"
              : "Confidence estimates textual alignment. A matching citation alone cannot establish operational enforcement."}
          </p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
            {bn ? "শুধু অপেক্ষমাণ" : "Pending only"} (
            {findings.filter((f) => f.human_review_status === "Pending").length})
          </label>
        </div>
        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
            {["ALL", "Implemented", "Partially Implemented", "Missing", "Not Verifiable"].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  filterStatus === st
                    ? "bg-brand-emerald text-dark-bg font-bold shadow-glow-sm"
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]"
                }`}
              >
                {st === "ALL" ? bn ? "সব" : "All" : <InterfaceLabel value={st} />}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ui("Search findings by code or text...")}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
            />
          </div>
        </div>

        {/* Findings List */}
        <div className="space-y-4">
          {filtered.map((f) => {
            const statusBadge =
              f.status === "Implemented"
                ? "bg-brand-forest/20 text-brand-mint border-brand-mint/30"
                : f.status === "Partially Implemented"
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  : "bg-red-500/10 text-red-400 border-red-500/20";

            return (
              <div
                key={f.id}
                className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3 hemla-card"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-brand-mint border border-brand-mint/20">
                      {f.requirement?.req_code || "N/A"}
                    </span>
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">
                      {f.requirement?.title || "Operational Compliance Control"}
                    </h3>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border self-start sm:self-auto font-mono ${statusBadge}`}
                  >
                    {f.evidence_warning ? (
                      bn ? (
                        "প্রমাণ অপর্যাপ্ত"
                      ) : (
                        "Insufficient evidence"
                      )
                    ) : (
                      <InterfaceLabel value={f.status} />
                    )}
                  </span>
                </div>

                {f.evidence_warning && (
                  <p className="text-sm font-semibold text-amber-600 dark:text-amber-300">
                    {bn
                      ? "পুরোনো ফলাফল · প্রমাণ যথেষ্ট নয়। নতুন করে তদন্ত করুন।"
                      : "Historical result · " +
                        f.evidence_warning +
                        ". Re-run before relying on this finding."}
                  </p>
                )}
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">{f.explanation}</p>

                {/* Evidence citation box */}
                {f.evidence_items?.[0]?.excerpt && (
                  <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-sm space-y-2">
                    <span className="font-bold text-brand-mint font-mono uppercase flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      {f.evidence_warning
                        ? bn
                          ? "অসমর্থিত উদ্ধৃতি"
                          : "Unsupported citation"
                        : bn
                          ? "উৎসের উদ্ধৃতি"
                          : "Source excerpt"}
                      {" · "}
                      {f.evidence_items[0].document_name} · {bn ? "পৃষ্ঠা" : "p."}{" "}
                      {f.evidence_items[0].page_number}
                    </span>
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                      {f.evidence_items?.[0]?.excerpt}
                    </p>
                  </div>
                )}

                {/* Action recommendation & Review */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-color)] text-xs">
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {ui("Confidence:")}{" "}
                    <strong className="text-brand-bright font-mono">{Math.round(f.confidence * 100)}%</strong>{" "}
                    {ui("• Verification:")}{" "}
                    <strong className="text-brand-mint font-mono">
                      <InterfaceLabel value={f.verification_status ?? "Unknown"} />
                    </strong>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {ui("Review:")}{" "}
                      <strong
                        className={
                          f.human_review_status === "Approved" ? "text-brand-bright" : "text-amber-400"
                        }
                      >
                        <InterfaceLabel value={f.human_review_status || "Pending"} />
                      </strong>
                    </span>
                    {!f.evidence_warning && (
                      <FindingReview
                        finding={f}
                        onSaved={(saved) =>
                          setFindings((prev) => prev.map((item) => (item.id === saved.id ? saved : item)))
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
