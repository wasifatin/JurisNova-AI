"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import { useEffect, useState } from "react";
import IntroVideo from "@/components/IntroVideo";
import AuditScannerModal from "@/components/AuditScannerModal";
import { executeAuditPdfExport } from "@/lib/exportAuditPdf";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";

import {
  ShieldCheck,
  SearchCode,
  AlertTriangle,
  FileCheck,
  ClipboardList,
  Bot,
  ArrowUpRight,
  Clock,
  Download,
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from "recharts";

export default function DashboardPage() {
  const ui = useUiText();

  const { language } = useLanguage();
  const bn = language === "bn";
  const [data, setData] = useState<C.Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [showIntro, setShowIntro] = useState(false);
  const [isScanningExport, setIsScanningExport] = useState(false);
  const [scanStepIndex, setScanStepIndex] = useState(0);

  useEffect(() => {
    // Only show intro if visiting directly in a fresh tab without having seen it
    const seen = sessionStorage.getItem("jurisnova_intro_seen");
    if (!seen) {
      setShowIntro(true);
    }

    const fetchDashboard = async () => {
      try {
        const res = await apiFetch<C.Dashboard>("/dashboard/stats");
        setData(res);
      } catch {
        return;
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const handleExportPdf = async () => {
    setIsScanningExport(true);
    setScanStepIndex(0);
    try {
      await executeAuditPdfExport((stepIndex) => {
        setScanStepIndex(stepIndex);
      });
    } catch (err) {
      console.error("PDF export error:", err);
    } finally {
      setTimeout(() => {
        setIsScanningExport(false);
      }, 600);
    }
  };

  const severity: Record<string, string> = {
    Critical: "অতি গুরুতর",
    High: "উচ্চ",
    Moderate: "মাঝারি",
    Medium: "মাঝারি",
    Low: "কম",
  };
  const risks = (data?.risk_distribution ?? []).map((row) => ({
    ...row,
    name: language === "bn" ? (severity[row.name] ?? row.name) : row.name,
  }));
  return (
    <>
      {data && showIntro && (
        <IntroVideo
          onComplete={() => {
            sessionStorage.setItem("jurisnova_intro_seen", "true");
            setShowIntro(false);
          }}
        />
      )}

      {/* Interactive Scanning & Data Ingestion Modal */}
      <AuditScannerModal isOpen={isScanningExport} currentStepIndex={scanStepIndex} />

      <>
        {!data ? (
          <p role="status">
            {loading
              ? language === "bn"
                ? "লোড হচ্ছে…"
                : "Loading…"
              : language === "bn"
                ? "ড্যাশবোর্ড পাওয়া যায়নি"
                : "Dashboard unavailable"}
          </p>
        ) : (
          <div className="overview space-y-6">
            {/* Top Header & Actions */}
            <div className="overview-title">
              <div>
                <h1>{language === "bn" ? "সুশাসন ড্যাশবোর্ড" : "Executive Governance Dashboard"}</h1>
                <p>
                  {data.organization_name} ·{" "}
                  {data.assessment_scope ?? (language === "bn" ? "এখনও মূল্যায়ন হয়নি" : "No assessments yet")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleExportPdf}
                  disabled={isScanningExport}
                  className="btn-hard-turkey flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)]/80 border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] transition-all hover:border-brand-mint/40"
                >
                  <Download className="w-4 h-4 text-brand-mint" />
                  <span>
                    {isScanningExport
                      ? language === "bn"
                        ? "স্ক্যান ও প্রস্তুত হচ্ছে..."
                        : "Preparing PDF…"
                      : language === "bn"
                        ? "নিরীক্ষার পিডিএফ"
                        : "Export PDF Audit"}
                  </span>
                </button>

                <Link
                  href="/compliance/analyze"
                  className="btn-hard-turkey flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all"
                >
                  <SearchCode className="w-4 h-4" />
                  <span>{language === "bn" ? "নতুন তদন্ত" : "New Investigation"}</span>
                </Link>
              </div>
            </div>

            {/* 1. Core Metric KPI Cards */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              {data.analysis_runtime && (
                <span className="text-[var(--text-secondary)]">
                  {data.analysis_runtime.inference_mode === "live_llm"
                    ? bn
                      ? "মডেল সংযুক্ত"
                      : "Configured model"
                    : bn
                      ? "স্থানীয় নিয়মভিত্তিক বিশ্লেষণ · লাইভ এলএলএম নেই"
                      : "Local rules and retrieval · No live LLM"}
                  {" · "}
                  {data.analysis_runtime.model}
                </span>
              )}
              {data.demo_mode && (
                <Link className="font-semibold underline underline-offset-4" href="/walkthrough">
                  {bn ? "নমুনা পর্যালোচনা দেখুন" : "Guided sample review"} →
                </Link>
              )}
            </div>
            <div className="metrics grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Card 1: Overall Score */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] relative overflow-hidden hemla-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {language === "bn" ? "সর্বশেষ মূল্যায়ন" : "Latest assessment"}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4 text-brand-bright" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {data.overall_compliance_score == null
                      ? "—"
                      : String(data.overall_compliance_score) + "%"}
                  </span>
                  <span className="text-xs font-semibold text-brand-mint flex items-center">
                    {data.jurisdiction}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-2">
                  {data?.controls_summary?.compliant ?? 0} {language === "bn" ? "টি বাস্তবায়িত (মোট " : "of "}{" "}
                  {data?.total_controls ?? 0}{" "}
                  {language === "bn" ? "টির মধ্যে)" : "workspace controls implemented"}
                </p>
              </div>

              {/* Card 2: Open Findings */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {language === "bn" ? "অমীমাংসিত বিষয়" : "Open findings"}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
                    <FileCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {data?.open_compliance_findings ?? 0}
                  </span>
                  <span className="text-xs text-amber-400 font-medium">
                    {language === "bn" ? "অনুমোদনের অপেক্ষায়" : "Awaiting approval"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-2">
                  {data.review_counts && (
                    <Link href="/compliance/findings" className="hover:underline">
                      {data.review_counts.total} {bn ? "মোট" : "total"} · {data.review_counts.Approved ?? 0}{" "}
                      {bn ? "অনুমোদিত" : "approved"} · {data.review_counts.Rejected ?? 0}{" "}
                      {bn ? "প্রত্যাখ্যাত" : "rejected"} · {data.review_counts.Overridden ?? 0}{" "}
                      {bn ? "সংশোধিত" : "overridden"}
                    </Link>
                  )}
                </p>
              </div>

              {/* Card 3: Critical Risks */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {language === "bn" ? "উচ্চ ও অতি গুরুতর ঝুঁকি" : "High and critical risks"}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {(data?.risks_summary?.critical ?? 0) + (data?.risks_summary?.high ?? 0)}
                  </span>
                  <span className="text-xs text-red-400 font-medium">
                    {data?.risks_summary?.critical ?? 0} {language === "bn" ? "অতি গুরুতর" : "critical"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-2">
                  {language === "bn" ? "ঝুঁকি সূত্র: সম্ভাব্যতা × প্রভাব (১-২৫)" : "Likelihood × impact (1–25)"}
                </p>
              </div>

              {/* Card 4: Remediation Tasks */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {language === "bn" ? "সংশোধনের কাজ" : "Corrective actions"}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center">
                    <ClipboardList className="w-4 h-4 text-brand-bright" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                    {data?.remediation_summary?.pending ?? 0}
                  </span>
                  <span className="text-xs text-brand-mint font-medium">
                    {language === "bn" ? "বাকি" : "pending"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] mt-2">
                  {data?.remediation_summary?.completed ?? 0}{" "}
                  {language === "bn" ? "পদক্ষেপ সম্পন্ন হয়েছে" : "completed or verified actions"}
                </p>
              </div>
            </div>

            {/* 2. Charts Section: Trend & Risk Matrix Breakdown */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Trend Chart (2 columns) */}
              <div className="xl:col-span-2 p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {language === "bn" ? "সময়ের সঙ্গে পরিপালন স্কোর" : "Compliance over time"}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {language === "bn" ? "সাম্প্রতিক মূল্যায়নের ফলাফল" : "Scores from the latest assessments"}
                    </p>
                  </div>
                  <span className="text-xs text-brand-mint font-mono font-semibold">
                    {data.compliance_trends.length}{" "}
                    {language === "bn"
                      ? "মূল্যায়ন"
                      : data.compliance_trends.length === 1
                        ? "assessment"
                        : "assessments"}
                  </span>
                </div>

                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data?.compliance_trends || []}>
                      <defs>
                        <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#69D5BC" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#16786B" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="month" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                      <YAxis
                        stroke="var(--text-secondary)"
                        fontSize={11}
                        domain={[0, 100]}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-color)",
                          borderRadius: "8px",
                          color: "var(--text-primary)",
                        }}
                        itemStyle={{ color: "var(--text-primary)" }}
                      />
                      <Area
                        isAnimationActive={false}
                        name={language === "bn" ? "পরিপালন" : "Compliance"}
                        type="monotone"
                        dataKey="score"
                        stroke="var(--ink-accent)"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#scoreGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Risk Severity Distribution (1 column) */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col justify-between hemla-card">
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">
                    {language === "bn" ? "মাত্রা অনুযায়ী ঝুঁকি" : "Risk by severity"}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mb-4">
                    {language === "bn" ? "সম্ভাবনা ও প্রভাবের ভিত্তিতে" : "Based on likelihood and impact"}
                  </p>

                  <div className="h-44 w-full flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          isAnimationActive={false}
                          data={risks}
                          innerRadius={48}
                          outerRadius={72}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {risks.map((entry, index: number) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--bg-elevated)",
                            borderColor: "var(--border-color)",
                            borderRadius: "8px",
                            color: "var(--text-primary)",
                          }}
                          itemStyle={{ color: "var(--text-primary)" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-1.5 pt-3 border-t border-[var(--border-color)]">
                  {risks.map((r, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color }} />
                        {r.name}
                      </span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {r.value} {language === "bn" ? "টি" : "items"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Operational Activity & Multi-Agent Tracing */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Multi-Agent Runs */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-brand-mint" />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {language === "bn" ? "এজেন্টের সাম্প্রতিক কাজ" : "Recent agent activity"}
                    </h3>
                  </div>
                  <Link
                    href="/agents"
                    className="text-xs text-brand-mint hover:underline flex items-center gap-1"
                  >
                    <span>{language === "bn" ? "সব দেখুন" : "View all"}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="space-y-3">
                  {(data?.recent_agent_runs || []).map((run) => (
                    <div
                      key={run.id}
                      className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {run.workflow_name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-[var(--text-secondary)]">
                          <span>
                            {language === "bn" ? "যাচাইকরণ:" : "Verification:"}{" "}
                            {Math.round(run.verification_score * 100)}%
                          </span>
                          <span>&bull;</span>
                          <span>
                            {language === "bn" ? "সময়:" : "Latency:"} {run.latency_ms}
                            {ui("ms")}
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-brand-forest/20 text-brand-mint border border-brand-mint/20">
                        {run.status === "FLAGGED_VERIFICATION" ? (
                          bn ? (
                            "পর্যালোচনা প্রয়োজন"
                          ) : (
                            "Review required"
                          )
                        ) : (
                          <InterfaceLabel value={run.status} />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming Remediation Deadlines */}
              <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {language === "bn" ? "কাজ শেষের সময়সীমা" : "Upcoming deadlines"}
                    </h3>
                  </div>
                  <Link
                    href="/remediation"
                    className="text-xs text-brand-mint hover:underline flex items-center gap-1"
                  >
                    <span>{language === "bn" ? "টাস্ক পরিচালনা" : "Manage tasks"}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="space-y-3">
                  {(data?.upcoming_deadlines || []).map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-center justify-between"
                    >
                      <div className="max-w-[70%]">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {task.title}
                        </p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                          {language === "bn" ? "বরাদ্দকৃত:" : "Assigned:"} {task.assigned_to}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          {language === "bn" ? "মেয়াদ:" : "Due:"} {task.due_date}
                        </span>
                        <p className="text-[9px] text-[var(--text-secondary)] mt-1">
                          <InterfaceLabel value={task.priority} />{" "}
                          {language === "bn" ? "অগ্রাধিকার" : "Priority"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    </>
  );
}
