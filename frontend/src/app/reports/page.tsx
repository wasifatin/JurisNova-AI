"use client";

import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";
import {
  FileSpreadsheet,
  Printer,
  Sparkles,
  ShieldCheck,
  Layers,
  Scale,
  Users,
  Activity,
  ChevronRight,
  RefreshCw,
  ClipboardCheck,
} from "lucide-react";

interface BriefData {
  report_title: string;
  dossier_code: string;
  jurisdiction: string;
  organization_name: string;
  compiled_date: string;
  governance_health_score: number;
  governance_health_label: string;
  kpis?: {
    total_grievances?: number;
    active_capital_projects?: number;
    tracked_procurements?: number;
    active_investigations?: number;
  };
  signals?: Array<{
    code: string;
    title: string;
    priority: string;
    risk_score: number;
    ai_confidence: number;
    affected_wards: string[];
    what_changed: string;
    recommended_actions: string[];
  }>;
  hero_case_summary?: {
    signal: string;
    affected_wards: string[];
    complaint_surge: string;
    cluster_concentration: string;
    resolution_duration: string;
    service_drop: string;
    connected_project: string;
    connected_procurement: string;
    ai_limitations: string;
  };
  investigations?: Array<{
    code: string;
    title: string;
    status: string;
    department: string;
    assigned_to: string;
    due_date: string;
  }>;
  methodology?: {
    service_delivery_weight: string;
    citizen_satisfaction_weight: string;
    project_delivery_weight: string;
    procurement_assurance_weight: string;
    resolution_efficiency_weight: string;
    description: string;
  };
}

export default function ExecutiveReportsPage() {
  const ui = useUiText();

  const { language, t } = useLanguage();
  const [data, setData] = useState<BriefData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);

  const fetchBrief = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<BriefData>("/governance/reports/brief");
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrief();
  }, []);

  const handleRegenerate = async () => {
    setGenerating(true);

    await fetchBrief();
    setGenerating(false);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!data)
    return (
      <>
        <p>{loading ? "Loading…" : "Report unavailable / প্রতিবেদন পাওয়া যায়নি"}</p>
      </>
    );
  const totalGrievances = (data?.kpis?.total_grievances ?? "—").toLocaleString();
  const activeProjects = (data?.kpis?.active_capital_projects ?? "—").toLocaleString();
  const trackedProcurements = (data?.kpis?.tracked_procurements ?? "—").toLocaleString();
  const activeInvestigations = (data?.kpis?.active_investigations ?? "—").toLocaleString();

  const formatWhatChanged = (wc: unknown): string => {
    if (!wc) return "Operational variance observed across service channels.";
    if (typeof wc === "string") return wc;
    if (typeof wc === "object") {
      return Object.entries(wc)
        .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
        .join(" • ");
    }
    return String(wc);
  };

  return (
    <>
      <div className="space-y-5 max-w-6xl mx-auto pb-8 print:max-w-none print:m-0 print:p-0">
        {/* Printable CSS overrides */}
        <style jsx global>{`
          @media print {
            body {
              background: #ffffff !important;
              color: #0c1923 !important;
            }
            header,
            aside,
            nav,
            .no-print {
              display: none !important;
            }
            .print-only {
              display: block !important;
            }
            .hemla-card {
              border: 1px solid #d1d5db !important;
              background: #ffffff !important;
              color: #111827 !important;
              box-shadow: none !important;
              break-inside: avoid;
            }
          }
          .print-only {
            display: none;
          }
        `}</style>

        {/* Page Header & Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4 no-print">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <FileSpreadsheet className="w-5 h-5 text-brand-mint" />
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--text-primary)]">
                {language === "bn" ? "নির্বাহী সুশাসন প্রতিবেদন" : data.report_title}
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {language === "bn" ? "ঢাকা সিটি সার্ভিসেস অথরিটি" : data.organization_name} &bull;{" "}
              {language === "bn" ? "আওতাধীন এলাকা: ঢাকা, বাংলাদেশ" : `Jurisdiction: ${data.jurisdiction}`} &bull;{" "}
              {data.compiled_date}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRegenerate}
              disabled={generating}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-brand-mint/40 text-xs font-bold text-[var(--text-primary)] flex items-center gap-2 transition-all shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-brand-mint ${generating ? "animate-spin" : ""}`} />
              <span>
                {generating ? (language === "bn" ? "প্রস্তুত হচ্ছে..." : "Synthesizing...") : t("label.regenerate")}
              </span>
            </button>

            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg text-xs font-bold shadow-glow-sm hover:opacity-95 flex items-center gap-2 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>{t("label.export_pdf")}</span>
            </button>
          </div>
        </div>

        {/* Section 1: Headline Governance Health & Weights */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Health Score Card */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3 hemla-card relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-brand-mint uppercase tracking-wider font-mono">
                {t("label.governance_health")}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-brand-bright border border-emerald-500/30">
                {language === "bn" ? "সক্রিয় বেঞ্চমার্ক" : "Active Baseline"}
              </span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl sm:text-5xl font-black text-brand-bright tracking-tight">
                {data.governance_health_score}
              </span>
              <span className="text-lg sm:text-xl font-bold text-[var(--text-secondary)]">/ 100</span>
            </div>

            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {language === "bn" ? "এআই-সহায়তাপ্রাপ্ত সুশাসন প্রস্তুতি নির্দেশক" : data.governance_health_label}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                {language === "bn"
                  ? "সেবা প্রদান, নাগরিক সন্তুষ্টি, মূলধনী প্রকল্পের অগ্রগতি এবং ক্রয় চুক্তির সমন্বয়ে প্রণীত ১০০-পয়েন্টের সামগ্রিক মূল্যায়ন সূচক।"
                  : data.methodology?.description}
              </p>
            </div>

            <div className="pt-2.5 border-t border-[var(--border-color)]">
              <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase mb-2">
                {t("label.methodology_weights")}:
              </p>
              <div className="grid grid-cols-5 gap-1 text-center font-mono text-[10px]">
                <div className="p-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="block font-bold text-brand-mint">
                    {data.methodology?.service_delivery_weight ?? "—"}
                  </span>
                  <span className="text-[8px] text-[var(--text-secondary)]">
                    {language === "bn" ? "সেবা" : "Service"}
                  </span>
                </div>
                <div className="p-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="block font-bold text-brand-mint">
                    {data.methodology?.citizen_satisfaction_weight ?? "—"}
                  </span>
                  <span className="text-[8px] text-[var(--text-secondary)]">
                    {language === "bn" ? "সন্তুষ্টি" : "Citizen"}
                  </span>
                </div>
                <div className="p-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="block font-bold text-brand-mint">
                    {data.methodology?.project_delivery_weight ?? "—"}
                  </span>
                  <span className="text-[8px] text-[var(--text-secondary)]">
                    {language === "bn" ? "প্রকল্প" : "Projects"}
                  </span>
                </div>
                <div className="p-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="block font-bold text-brand-mint">
                    {data.methodology?.procurement_assurance_weight ?? "—"}
                  </span>
                  <span className="text-[8px] text-[var(--text-secondary)]">
                    {language === "bn" ? "ক্রয়" : "Procure"}
                  </span>
                </div>
                <div className="p-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="block font-bold text-brand-mint">
                    {data.methodology?.resolution_efficiency_weight ?? "—"}
                  </span>
                  <span className="text-[8px] text-[var(--text-secondary)]">
                    {language === "bn" ? "গতি" : "Turnaround"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Core Operational KPIs */}
          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1.5 hemla-card">
              <div className="flex items-center justify-between text-brand-mint">
                <Users className="w-4 h-4" />
                <span className="text-[9px] font-mono font-bold">{ui("100% AUDITED")}</span>
              </div>
              <p className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">{totalGrievances}</p>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">{t("label.citizen_grievances")}</p>
              <span className="text-[10px] text-brand-bright font-mono block">
                {language === "bn" ? "৪টি মূল ওয়ার্ডে ৭৮%" : "78% in 4 Priority Wards"}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1.5 hemla-card">
              <div className="flex items-center justify-between text-brand-mint">
                <Layers className="w-4 h-4" />
                <span className="text-[9px] font-mono font-bold">{ui("CAPITAL")}</span>
              </div>
              <p className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">{activeProjects}</p>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">{t("label.tracked_projects")}</p>
              <span className="text-[10px] text-amber-400 font-mono block">
                {language === "bn" ? "৩টি পর্যালোচনায়" : "3 Need Review"}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1.5 hemla-card">
              <div className="flex items-center justify-between text-brand-mint">
                <Scale className="w-4 h-4" />
                <span className="text-[9px] font-mono font-bold">{ui("CONTRACTS")}</span>
              </div>
              <p className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">{trackedProcurements}</p>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("label.procurement_tenders")}
              </p>
              <span className="text-[10px] text-amber-400 font-mono block">PROC-2026-041</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-1.5 hemla-card">
              <div className="flex items-center justify-between text-brand-mint">
                <ClipboardCheck className="w-4 h-4" />
                <span className="text-[9px] font-mono font-bold">{ui("CASES")}</span>
              </div>
              <p className="text-xl sm:text-2xl font-black text-brand-bright">{activeInvestigations}</p>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {t("label.active_investigations")}
              </p>
              <span className="text-[10px] text-brand-mint font-mono block">INV-2026-001</span>
            </div>
          </div>
        </div>

        {/* Section 2: Hero Case Summary */}
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-brand-forest/30 via-[var(--bg-card)] to-[var(--bg-card)] border border-brand-mint/40 space-y-3.5 hemla-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-bright" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint font-mono">
                {t("label.key_findings")}
              </h2>
            </div>
            <span className="text-[11px] font-mono font-bold text-red-400 bg-red-500/10 px-2.5 py-0.5 rounded border border-red-500/20 self-start sm:self-auto">
              {t("label.high_priority")} &bull; {t("label.risk_score")}: 74 &bull; {t("label.ai_confidence")}: 87%
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
              {data.hero_case_summary?.signal}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {language === "bn"
                ? "বহুমাত্রিক উপাত্ত সংশ্লেষণে বর্জ্য সংগ্রহ সেবায় ধারাবাহিক সংকট চিহ্নিত হয়েছে। নাগরিক অভিযোগ ৩১% বৃদ্ধি পেয়েছে, গড় সমাধানের সময় ১৮% দীর্ঘায়িত হয়েছে এবং সেবা প্রদান মান ১৪% হ্রাস পেয়েছে।"
                : "Multi-source cross-correlation indicates synchronized degradation across civic service channels. Citizen grievances escalated by 31% with an 18% increase in mean turnaround time and a 14% drop in operational metrics across Wards 2, 5, 8, and 12."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
              <span className="text-[10px] font-bold text-brand-mint uppercase font-mono">
                {t("label.connected_project")}:
              </span>
              <p className="text-xs text-[var(--text-primary)] font-medium">
                {data.hero_case_summary?.connected_project}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
              <span className="text-[10px] font-bold text-brand-mint uppercase font-mono">
                {t("label.connected_procurement")}:
              </span>
              <p className="text-xs text-[var(--text-primary)] font-medium">
                {data.hero_case_summary?.connected_procurement}
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Active Signals Directory */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-mono flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-mint" />
              <span>{language === "bn" ? "সক্রিয় সুশাসন সংকেতসমূহ" : "Catalog of Active Governance Signals"}</span>
            </h2>
            <Link
              href="/signals"
              className="text-xs font-bold text-brand-mint hover:underline flex items-center gap-1 no-print"
            >
              <span>{t("label.view_signals")}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {data.signals?.map((sig) => (
              <div
                key={sig.code}
                className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-2.5 hemla-card flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-brand-bright bg-brand-forest/20 px-2 py-0.5 rounded border border-brand-mint/20">
                      {sig.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                        sig.priority.includes("High")
                          ? "bg-red-500/15 text-red-300 border-red-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      <InterfaceLabel value={sig.priority} />
                    </span>
                  </div>

                  <h3 className="text-xs font-bold text-[var(--text-primary)]">{sig.title}</h3>

                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed line-clamp-3">
                    {formatWhatChanged(sig.what_changed)}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--border-color)] flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                  <span>
                    {t("label.risk_score")}:{" "}
                    <strong className="text-[var(--text-primary)]">{sig.risk_score}</strong>
                  </span>
                  <span>
                    {t("label.ai_confidence")}: <strong className="text-brand-bright">{sig.ai_confidence}%</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 4: Recommended Action Plan */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3.5 hemla-card">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] font-mono flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-brand-mint" />
              <span>{t("label.action_plan")}</span>
            </h2>
            <Link
              href="/actions"
              className="text-xs font-bold text-brand-mint hover:underline flex items-center gap-1 no-print"
            >
              <span>{t("label.open_action_center")}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.signals?.[0]?.recommended_actions.map((act, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-start gap-2.5"
              >
                <span className="w-5 h-5 rounded-full bg-brand-emerald text-dark-bg font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">{act}</p>
                  <p className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-mono">
                    {language === "bn"
                      ? "বিভাগ: বর্জ্য ব্যবস্থাপনা ও ক্রয় • সময়সীমা: ৭ দিন"
                      : "Target: Waste Management • SLA: 7 Days • Status: Actionable"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Cryptographic Hash Footer */}
        <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-[11px] text-[var(--text-secondary)]">
          <div className="space-y-0.5">
            <p className="font-bold text-[var(--text-primary)] text-[11px]">
              {language === "bn" ? "প্রতিবেদনের নম্বর" : "Report reference"}
            </p>
            <p className="text-[10px] text-brand-bright break-all">{data.dossier_code}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ShieldCheck className="w-4 h-4 text-brand-mint" />
            <span>{language === "bn" ? "নমুনা তথ্য" : "Synthetic demo data"}</span>
          </div>
        </div>
      </div>
    </>
  );
}
