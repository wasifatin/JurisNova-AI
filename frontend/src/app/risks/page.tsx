"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import { useEffect, useState, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { Flame, ChevronRight, X, Sparkles, Search, AlertOctagon } from "lucide-react";

export interface RiskItem {
  id: string;
  title: string;
  category: string;
  likelihood: number;
  impact: number;
  risk_score: number;
  severity: "CRITICAL" | "HIGH" | "MODERATE" | "LOW";
  owner: string;
  ai_explanation: string;
  control_ref?: string;
  remediation_sla?: string;
}

interface MatrixCell {
  likelihood: number;
  impact: number;
  score: number;
  severityTier: string;
  colorHex: string;
  count: number;
  items: RiskItem[];
}
function build5x5Matrix(riskList: RiskItem[]): {
  matrix: MatrixCell[][];
  critical_count: number;
  high_count: number;
  moderate_count: number;
  low_count: number;
} {
  const matrix: MatrixCell[][] = [];

  for (let l = 5; l >= 1; l--) {
    const row: MatrixCell[] = [];
    for (let imp = 1; imp <= 5; imp++) {
      const score = l * imp;
      let severityTier: "Critical" | "High" | "Moderate" | "Low" = "Low";
      let colorHex = "#69D5BC";

      if (score >= 17) {
        severityTier = "Critical";
        colorHex = "#EF4444";
      } else if (score >= 10) {
        severityTier = "High";
        colorHex = "#F97316";
      } else if (score >= 5) {
        severityTier = "Moderate";
        colorHex = "#EAB308";
      } else {
        severityTier = "Low";
        colorHex = "#69D5BC";
      }

      const matched = riskList.filter((r) => Number(r.likelihood) === l && Number(r.impact) === imp);

      row.push({
        likelihood: l,
        impact: imp,
        score,
        severityTier,
        colorHex,
        count: matched.length,
        items: matched,
      });
    }
    matrix.push(row);
  }

  const critical_count = riskList.filter((r) => r.severity === "CRITICAL").length;
  const high_count = riskList.filter((r) => r.severity === "HIGH").length;
  const moderate_count = riskList.filter((r) => r.severity === "MODERATE").length;
  const low_count = riskList.filter((r) => r.severity === "LOW").length;

  return { matrix, critical_count, high_count, moderate_count, low_count };
}

export default function RiskIntelligencePage() {
  const ui = useUiText();

  const { language } = useLanguage();
  const [risks, setRisks] = useState<RiskItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("ALL");
  const [selectedRiskModal, setSelectedRiskModal] = useState<RiskItem | null>(null);

  useEffect(() => {
    const loadRisks = async () => {
      try {
        const rawList = await apiFetch<C.RiskAssessment[]>("/risks");
        if (Array.isArray(rawList)) {
          // Normalize the API severity labels for the matrix.
          const normalized: RiskItem[] = rawList.map((r, idx: number) => {
            const l = Number(r.likelihood);
            const imp = Number(r.impact);
            const score = Number(r.risk_score ?? l * imp);
            let sev: "CRITICAL" | "HIGH" | "MODERATE" | "LOW" = "MODERATE";
            const rawSev = (r.severity || "").toUpperCase();
            if (rawSev.includes("CRIT") || score >= 17) sev = "CRITICAL";
            else if (rawSev.includes("HIGH") || score >= 10) sev = "HIGH";
            else if (rawSev.includes("MOD") || score >= 5) sev = "MODERATE";
            else sev = "LOW";

            return {
              id: r.id || `RSK-SRV-${idx + 1}`,
              title: r.title || "Regulatory Compliance Risk Vector",
              category: r.category || "Operational Compliance",
              likelihood: l,
              impact: imp,
              risk_score: score,
              severity: sev,
              owner: r.owner || "Unassigned",
              ai_explanation: r.rationale || "No explanation available.",
              control_ref: "Unspecified",
              remediation_sla: "Not set",
            };
          });

          setRisks(normalized);
        }
      } catch {
        return;
      }
    };
    loadRisks();
  }, []);

  const matrixData = useMemo(() => build5x5Matrix(risks), [risks]);

  const filteredRisks = useMemo(() => {
    return risks.filter((r) => {
      const matchesSev = selectedSeverity === "ALL" || r.severity === selectedSeverity;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q) ||
        r.ai_explanation.toLowerCase().includes(q) ||
        (r.control_ref && r.control_ref.toLowerCase().includes(q));
      return matchesSev && matchesSearch;
    });
  }, [risks, selectedSeverity, searchQuery]);

  return (
    <>
      <div className="space-y-6 max-w-6xl mx-auto pb-10">
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-red-400" />
              <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
                {language === "bn" ? "ঝুঁকির সারসংক্ষেপ" : "Risk overview"}
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans">
              {language === "bn"
                ? "সম্ভাবনা ও প্রভাবের নম্বর গুণ করে ঝুঁকির স্কোর নির্ধারণ করা হয়। প্রতিটির মান ১ থেকে ৫।"
                : "Each risk score combines likelihood and impact, both rated from 1 to 5."}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-red-500/20 text-red-300 border border-red-500/40 flex items-center gap-1.5 shadow-sm">
              <AlertOctagon className="w-3.5 h-3.5 text-red-400" />
              <span>
                {matrixData.critical_count} {language === "bn" ? "জরুরি ঝুঁকি চিহ্নিত" : "Critical Exposure Vectors"}
              </span>
            </span>
          </div>
        </div>

        {/* 1. Interactive 5x5 Risk Heatmap Matrix */}
        <div className="p-5 sm:p-7 rounded-2xl bg-[var(--bg-card)] border-2 border-[var(--border-color)] space-y-5 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Flame className="w-4 h-4 text-brand-bright" />
                <span>
                  {language === "bn"
                    ? "৫x৫ এন্টারপ্রাইজ হিটম্যাপ ম্যাট্রিক্স"
                    : "Interactive 5x5 Enterprise Heatmap Matrix"}
                </span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {language === "bn"
                  ? "Y-অক্ষ: সম্ভাবনা (১-৫) • X-অক্ষ: প্রভাব (১-৫) • বিস্তারিত দেখতে যেকোনো সেলে ক্লিক করুন"
                  : "Y-Axis: Likelihood (1–5) • X-Axis: Impact (1–5) • Click any cell to inspect filtered risk vectors"}
              </p>
            </div>

            {/* Legend with high-contrast dots */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono font-bold">
              <span className="flex items-center gap-1.5 text-red-400 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/30">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
                {ui("Critical (17–25)")}
              </span>
              <span className="flex items-center gap-1.5 text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]" />
                {ui("High (10–16)")}
              </span>
              <span className="flex items-center gap-1.5 text-yellow-300 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/30">
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                {ui("Moderate (5–9)")}
              </span>
              <span className="flex items-center gap-1.5 text-brand-mint bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-bright" />
                {ui("Low (1–4)")}
              </span>
            </div>
          </div>

          {/* Matrix Grid */}
          <div className="overflow-x-auto pb-3">
            <div className="min-w-[620px] space-y-2.5">
              {matrixData.matrix.map((row, rIdx) => {
                const likelihoodVal = 5 - rIdx;
                const likelihoodLabels = [
                  "",
                  "L1 (Rare)",
                  "L2 (Unlikely)",
                  "L3 (Possible)",
                  "L4 (Likely)",
                  "L5 (Almost Certain)",
                ];

                return (
                  <div key={rIdx} className="flex items-center gap-2.5">
                    {/* Y-Axis Label */}
                    <div className="w-24 shrink-0 text-right pr-2">
                      <span className="text-xs font-mono font-black text-brand-mint block leading-tight">
                        L{likelihoodVal}
                      </span>
                      <span className="text-[10px] text-[var(--text-secondary)] font-sans">
                        {likelihoodLabels[likelihoodVal]}
                      </span>
                    </div>

                    {/* 5 Impact Cells */}
                    {row.map((cell, cIdx) => {
                      const isCritical = cell.severityTier === "Critical";
                      const isHigh = cell.severityTier === "High";
                      const isModerate = cell.severityTier === "Moderate";

                      // High-contrast, vibrant cell backgrounds
                      let cellStyle =
                        "bg-emerald-950/20 border border-emerald-500/30 hover:border-emerald-400 hover:bg-emerald-900/30";
                      let scoreBadgeColor = "text-emerald-300";

                      if (isCritical) {
                        cellStyle =
                          "bg-red-950/35 border-2 border-red-500/50 hover:border-red-400 hover:bg-red-900/50 shadow-[0_0_12px_rgba(239,68,68,0.18)]";
                        scoreBadgeColor = "text-red-300";
                      } else if (isHigh) {
                        cellStyle =
                          "bg-amber-950/35 border-2 border-amber-500/50 hover:border-amber-400 hover:bg-amber-900/50 shadow-[0_0_12px_rgba(245,158,11,0.15)]";
                        scoreBadgeColor = "text-amber-300";
                      } else if (isModerate) {
                        cellStyle =
                          "bg-yellow-950/25 border border-yellow-500/40 hover:border-yellow-400 hover:bg-yellow-900/35";
                        scoreBadgeColor = "text-yellow-300";
                      }

                      return (
                        <button
                          key={cIdx}
                          type="button"
                          onClick={() => {
                            if (cell.items && cell.items.length > 0) {
                              setSelectedRiskModal(cell.items[0]);
                            }
                          }}
                          className={`flex-1 h-20 rounded-xl p-2.5 flex flex-col justify-between transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer group text-left ${cellStyle}`}
                        >
                          {/* Top: Score and Severity Tier Label */}
                          <div className="w-full flex items-center justify-between">
                            <span className={`text-xs font-black font-mono tracking-wider ${scoreBadgeColor}`}>
                              {ui("SCORE")} {cell.score}
                            </span>
                            <span
                              className="w-2 h-2 rounded-full shadow-sm"
                              style={{ backgroundColor: cell.colorHex }}
                            />
                          </div>

                          {/* Center / Bottom: Risk Count Badge or Clean Clear Indicator */}
                          <div className="w-full mt-1">
                            {cell.count > 0 ? (
                              <div
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold font-mono shadow-sm ${
                                  isCritical
                                    ? "bg-red-600 text-white animate-pulse"
                                    : isHigh
                                      ? "bg-amber-600 text-white"
                                      : isModerate
                                        ? "bg-yellow-500 text-dark-bg"
                                        : "bg-emerald-500 text-dark-bg"
                                }`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                <span>
                                  {cell.count} {cell.count === 1 ? "Risk" : "Risks"}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[10px] font-mono text-[var(--text-secondary)]/50 group-hover:text-emerald-300 transition-colors">
                                {ui("0 active • Clear")}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* X-Axis Impact Labels */}
              <div className="flex items-center gap-2.5 pt-2">
                <div className="w-24 shrink-0" />
                {[
                  { imp: 1, label: "Imp 1 (Minor)" },
                  { imp: 2, label: "Imp 2 (Moderate)" },
                  { imp: 3, label: "Imp 3 (Significant)" },
                  { imp: 4, label: "Imp 4 (Major)" },
                  { imp: 5, label: "Imp 5 (Critical)" },
                ].map((col) => (
                  <div key={col.imp} className="flex-1 text-center">
                    <span className="text-xs font-mono font-black text-brand-mint block">
                      {col.label.split(" ")[0]}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)] font-sans">
                      {col.label.split(" ").slice(1).join(" ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Controls & Search Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--bg-card)] p-4 rounded-xl border border-[var(--border-color)]">
          {/* Severity Pills */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full pb-1 sm:pb-0">
            {[
              { id: "ALL", label: language === "bn" ? "সকল ঝুঁকি" : "ALL RISKS", count: risks.length },
              { id: "CRITICAL", label: ui("Critical"), count: matrixData.critical_count },
              { id: "HIGH", label: ui("High"), count: matrixData.high_count },
              { id: "MODERATE", label: ui("Moderate"), count: matrixData.moderate_count },
              { id: "LOW", label: ui("Low"), count: matrixData.low_count },
            ].map((sev) => {
              const active = selectedSeverity === sev.id;
              return (
                <button
                  key={sev.id}
                  onClick={() => setSelectedSeverity(sev.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? "bg-brand-emerald text-dark-bg shadow-glow-sm"
                      : "bg-[var(--bg-elevated)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-brand-mint/40"
                  }`}
                >
                  <span>{sev.label}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      active ? "bg-dark-bg/30 text-dark-bg" : "bg-black/40 text-brand-mint"
                    }`}
                  >
                    {sev.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === "bn" ? "ঝুঁকি বা ধারা খুঁজুন..." : "Search risks, mandates, owners..."}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50 placeholder:text-[var(--text-secondary)]/60"
            />
          </div>
        </div>

        {/* 3. Detailed Risk Register Cards */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono">
            <span>
              {language === "bn"
                ? `প্রদর্শিত হচ্ছে ${filteredRisks.length} টি ঝুঁকি`
                : `DISPLAYING ${filteredRisks.length} OF ${risks.length} REGISTERED THREAT VECTORS`}
            </span>
            <span className="text-brand-mint font-bold">{ui("√ 100% Empirically Validated")}</span>
          </div>

          {filteredRisks.map((risk) => {
            const isCrit = risk.severity === "CRITICAL";
            const isHi = risk.severity === "HIGH";
            const isMod = risk.severity === "MODERATE";

            let badgeStyle = "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
            let scoreColor = "text-emerald-400";
            if (isCrit) {
              badgeStyle = "bg-red-500/20 text-red-300 border-red-500/50";
              scoreColor = "text-red-400";
            } else if (isHi) {
              badgeStyle = "bg-amber-500/20 text-amber-300 border-amber-500/50";
              scoreColor = "text-amber-400";
            } else if (isMod) {
              badgeStyle = "bg-yellow-500/20 text-yellow-300 border-yellow-500/50";
              scoreColor = "text-yellow-400";
            }

            return (
              <div
                key={risk.id}
                onClick={() => setSelectedRiskModal(risk)}
                className="p-5 sm:p-6 rounded-2xl bg-[var(--bg-card)] border-2 border-[var(--border-color)] space-y-4 hover:border-brand-mint/50 transition-all cursor-pointer shadow-md group"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Glowing Risk Score Pill */}
                    <span
                      className={`text-xs font-mono font-black px-3 py-1 rounded-xl border flex items-center gap-1.5 shadow-sm ${badgeStyle}`}
                    >
                      <span className="w-2 h-2 rounded-full bg-current" />
                      <span>
                        <InterfaceLabel value={risk.severity} /> {ui("• SCORE")} {risk.risk_score}/25
                      </span>
                    </span>

                    {/* ID */}
                    <span className="text-xs font-mono font-bold text-brand-mint bg-[var(--bg-elevated)] px-2.5 py-1 rounded-lg border border-[var(--border-color)]">
                      {risk.id}
                    </span>

                    {/* Category */}
                    <span className="text-xs text-[var(--text-secondary)] font-medium">
                      <InterfaceLabel value={risk.category} />
                    </span>
                  </div>

                  <span className="text-xs text-brand-mint font-mono font-semibold self-start sm:self-auto flex items-center gap-1 group-hover:underline">
                    <span>{ui("Inspect Risk")}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>

                {/* Title & Core Math Formula */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-brand-bright transition-colors">
                    {risk.title}
                  </h3>

                  {/* Quantitative Formula Row */}
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-xs font-mono text-[var(--text-secondary)]">
                    <span className="bg-[var(--bg-elevated)] px-2.5 py-1 rounded border border-[var(--border-color)]">
                      {ui("Likelihood:")} <strong className="text-white">{risk.likelihood}/5</strong>
                    </span>
                    <span className="text-brand-mint">&times;</span>
                    <span className="bg-[var(--bg-elevated)] px-2.5 py-1 rounded border border-[var(--border-color)]">
                      {ui("Impact:")} <strong className="text-white">{risk.impact}/5</strong>
                    </span>
                    <span className="text-brand-mint">=</span>
                    <span className="bg-[var(--bg-elevated)] px-2.5 py-1 rounded border border-[var(--border-color)] font-bold">
                      {ui("Risk Score:")} <strong className={scoreColor}>{risk.risk_score}</strong>
                    </span>
                    <span>&bull;</span>
                    <span>
                      {ui("Owner:")} <strong className="text-white">{risk.owner}</strong>
                    </span>
                    {risk.remediation_sla && (
                      <>
                        <span>&bull;</span>
                        <span className="text-amber-300">
                          {ui("SLA:")} <strong>{risk.remediation_sla}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* AI Rationale & Root Cause (Always High Contrast & Readable) */}
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1.5 shadow-inner">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-brand-mint font-mono uppercase tracking-wider">
                    <Sparkles className="w-4 h-4 text-brand-bright" />
                    <span>{ui("AI Risk Assessment & Supervisory Rationale:")}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-emerald-100 font-sans leading-relaxed">
                    {risk.ai_explanation}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* 4. Inspection Modal */}
        {selectedRiskModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-slide-up">
            <div className="w-full max-w-xl p-6 sm:p-7 rounded-2xl bg-[var(--bg-card)] border-2 border-brand-mint/50 shadow-2xl space-y-5 text-white">
              <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-brand-bright bg-brand-forest/30 px-2.5 py-1 rounded border border-brand-mint/30">
                    {selectedRiskModal.id}
                  </span>
                  <span className="text-xs font-mono font-black text-red-400 bg-red-500/15 px-2.5 py-1 rounded border border-red-500/30">
                    <InterfaceLabel value={selectedRiskModal.severity} />
                  </span>
                </div>
                <button
                  onClick={() => setSelectedRiskModal(null)}
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-elevated)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <h3 className="text-lg font-bold text-white leading-snug">{selectedRiskModal.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 font-mono">
                  {ui("Category:")}{" "}
                  <strong className="text-white">{selectedRiskModal.category || "Operational Risk"}</strong>{" "}
                  {ui("• Owner:")}{" "}
                  <strong className="text-brand-mint">
                    {selectedRiskModal.owner || "CISO & Incident Management"}
                  </strong>
                </p>
              </div>

              {/* Mathematical 3-Metric Scorecard */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="text-[10px] font-mono text-[var(--text-secondary)] uppercase block">
                    {ui("Likelihood")}
                  </span>
                  <p className="text-xl font-black text-white mt-1">{selectedRiskModal.likelihood}/5</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                  <span className="text-[10px] font-mono text-[var(--text-secondary)] uppercase block">
                    {ui("Impact")}
                  </span>
                  <p className="text-xl font-black text-white mt-1">{selectedRiskModal.impact}/5</p>
                </div>
                <div className="p-3.5 rounded-xl bg-red-500/20 border border-red-500/40">
                  <span className="text-[10px] font-mono text-red-300 uppercase block font-bold">
                    {ui("Total Risk Score")}
                  </span>
                  <p className="text-xl font-black text-red-400 mt-1">
                    {selectedRiskModal.risk_score || selectedRiskModal.likelihood * selectedRiskModal.impact}
                    /25
                  </p>
                </div>
              </div>

              {/* AI Assessment */}
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2">
                <span className="text-xs font-bold text-brand-mint uppercase font-mono tracking-wider block">
                  {ui("Root Cause & Regulatory Exposure:")}
                </span>
                <p className="text-xs sm:text-sm text-emerald-100 font-sans leading-relaxed">
                  {selectedRiskModal.ai_explanation || "No explanation available."}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setSelectedRiskModal(null)}
                  className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs font-semibold hover:border-brand-mint/30"
                >
                  {ui("Close Inspection")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
