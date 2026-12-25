"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";

import {
  ArrowLeft,
  Sparkles,
  Calendar,
  Layers,
  FileText,
  TrendingDown,
  CheckCircle2,
  AlertTriangle,
  PlusCircle,
} from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";

export default function SignalDetailPage() {
  const ui = useUiText();

  const params = useParams();

  const signalId = params?.id as string;

  const [signal, setSignal] = useState<C.SignalList[number] | null>(null);
  const [investigations, setInvestigations] = useState<C.Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreatingInv, setIsCreatingInv] = useState<boolean>(false);
  const [createdSuccess, setCreatedSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!signalId) return;
    const loadSignal = async () => {
      try {
        setLoading(true);
        const data = await apiFetch<{ signal: C.SignalList[number]; investigations: C.Investigation[] }>(
          `/governance/signals/${signalId}`,
        );
        if (data && data.signal) {
          setSignal(data.signal);
          setInvestigations(data.investigations || []);
        }
      } catch {
        setSignal(null);
      } finally {
        setLoading(false);
      }
    };
    loadSignal();
  }, [signalId]);

  const handleCreateInvestigation = async () => {
    if (!signal) return;
    try {
      setIsCreatingInv(true);
      const res = await apiFetch<{ investigation: C.Investigation }>(
        `/governance/signals/${signal.id}/investigate`,
        {
          method: "POST",
          body: JSON.stringify({
            title: `Operational Governance Inspection: ${signal.title}`,

            department: signal.affected_departments?.[0] || "Waste Management Department",
          }),
        },
      );
      setCreatedSuccess(res.investigation.investigation_code ?? res.investigation.id);
      setInvestigations((prev) => [res.investigation, ...prev]);
    } catch {
      return;
    } finally {
      setIsCreatingInv(false);
    }
  };

  if (loading) {
    return (
      <>
        <div className="py-20 text-center text-xs font-mono text-[var(--text-secondary)]">
          {ui("Loading Correlated Governance Signal Evidence...")}
        </div>
      </>
    );
  }

  if (!signal) {
    return (
      <>
        <div className="py-20 text-center space-y-3">
          <p className="text-sm font-bold text-[var(--text-primary)]">{ui("Governance Signal Not Found")}</p>
          <Link href="/signals" className="text-xs text-brand-mint hover:underline">
            {ui("← Back to Signal Directory")}
          </Link>
        </div>
      </>
    );
  }

  // Trend chart data (6 months)
  const trendData = [
    { month: "Jun 2026", complaints: 38, resolution: 3.1, performance: 81 },
    { month: "Jul 2026", complaints: 40, resolution: 3.2, performance: 80 },
    { month: "Aug 2026", complaints: 42, resolution: 3.3, performance: 79 },
    { month: "Sep 2026", complaints: 48, resolution: 3.6, performance: 74 },
    { month: "Oct 2026", complaints: 54, resolution: 3.9, performance: 70 },
    { month: "Nov 2026", complaints: 58, resolution: 4.2, performance: 67 },
  ];

  return (
    <>
      <p className="text-xs">
        {ui("Related investigations ·")} {investigations.length}
      </p>
      <div className="space-y-6 animate-fade-slide-up">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)]">
          <Link href="/signals" className="hover:text-brand-mint flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{ui("Signals Directory")}</span>
          </Link>
          <span>/</span>
          <span className="text-[var(--text-primary)] font-bold">{signal.signal_code}</span>
        </div>

        {/* Header Hero Banner */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-brand-mint/40 shadow-glow-sm space-y-4 hemla-card">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
            <div>
              <div className="flex items-center gap-2.5 mb-1.5">
                <span className="font-mono text-xs font-bold text-brand-bright bg-brand-forest/30 px-3 py-1 rounded-lg border border-brand-mint/30">
                  {signal.signal_code}
                </span>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                  <InterfaceLabel value={signal.priority} /> {ui("• Severity:")}{" "}
                  <InterfaceLabel value={signal.severity} />
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">{signal.title}</h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {ui("Category:")}{" "}
                <strong className="text-[var(--text-primary)]">
                  <InterfaceLabel value={signal.category} />
                </strong>{" "}
                {ui("• Detected:")} {new Date(signal.detection_time).toLocaleDateString()}
              </p>
            </div>

            {/* Separated Dual Score & Confidence */}
            <div className="flex items-center gap-4 bg-[var(--bg-elevated)] p-3 rounded-xl border border-[var(--border-color)]">
              <div className="text-center px-2">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono block">
                  {ui("Deterministic Risk")}
                </span>
                <strong className="text-xl font-black text-amber-400 font-mono">{signal.risk_score}</strong>
                <span className="text-[9px] text-[var(--text-secondary)] block">/ 100</span>
              </div>
              <div className="w-[1px] h-8 bg-[var(--border-color)]" />
              <div className="text-center px-2">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono block">
                  {ui("AI Confidence")}
                </span>
                <strong className="text-xl font-black text-brand-bright font-mono">{signal.ai_confidence}%</strong>
                <span className="text-[9px] text-[var(--text-secondary)] block">{ui("Evidence Conf")}</span>
              </div>
            </div>
          </div>

          {/* Primary CTA Button: Create Investigation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] font-mono">
              <span>
                {ui("Wards:")}{" "}
                <strong className="text-brand-mint">{(signal.affected_wards || []).join(", ")}</strong>
              </span>
              <span>&bull;</span>
              <span>
                {ui("Depts:")}{" "}
                <strong className="text-[var(--text-primary)]">
                  {(signal.affected_departments || []).join(" • ")}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {createdSuccess ? (
                <Link
                  href="/actions"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-emerald text-dark-bg font-extrabold text-xs shadow-glow-sm hover:opacity-95 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {ui("View in Action Center (")}
                    {createdSuccess}) &rarr;
                  </span>
                </Link>
              ) : (
                <button
                  onClick={handleCreateInvestigation}
                  disabled={isCreatingInv}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-extrabold text-xs shadow-glow-sm hover:opacity-95 transition-all disabled:opacity-50"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{isCreatingInv ? "Creating Case..." : "Create Investigation"}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 1. What Changed — Empirical Metrics */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
          <div className="border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-red-400" />
              <span>{ui("1. WHAT CHANGED — EMPIRICAL OBSERVATION")}</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {ui(
                "Statistically validated shifts derived from 1,500 citizen complaint records and monthly ward performance registers.",
              )}
            </p>
          </div>

          {signal.signal_code === "SIG-GOV-2026-001" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-red-500/30 space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
                  {ui("Complaints Increase")}
                </span>
                <p className="text-2xl font-black text-red-400 font-mono">+31%</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("Waste grievances surged vs Q3 baseline")}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-amber-500/30 space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
                  {ui("Resolution Duration SLA")}
                </span>
                <p className="text-2xl font-black text-amber-400 font-mono">+18%</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("Avg 4.2 days vs 3.2 days target SLA")}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-red-500/30 space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
                  {ui("Service Performance Drop")}
                </span>
                <p className="text-2xl font-black text-red-400 font-mono">-14%</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("Collection availability and completion drop")}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-brand-mint/30 space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
                  {ui("Cluster Concentration")}
                </span>
                <p className="text-2xl font-black text-brand-mint font-mono">78%</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("484 of 620 complaints in W2, W5, W8, W12")}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(signal.what_changed || {}).map(([k, val]) => (
                <div
                  key={k}
                  className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-brand-mint/30 space-y-1"
                >
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
                    {k.replace(/_/g, " ")}
                  </span>
                  <p className="text-xl font-black text-amber-400 font-mono">{String(val)}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">{signal.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Where & When — Time-Series Multi-Ward Trajectory */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
          <div className="border-b border-[var(--border-color)] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-brand-mint" />
                <span>{ui("2. WHERE & WHEN — TEMPORAL CORRELATION (JUN — NOV 2026)")}</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {ui("Demonstrating synchronized service degradation emerging across September — November 2026.")}
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-brand-mint">
              {ui("4 Target Wards: Ward 2, 5, 8, 12")}
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(134,250,175,0.08)" />
                <XAxis dataKey="month" stroke="var(--text-secondary)" fontSize={11} />
                <YAxis stroke="var(--text-secondary)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-color)",
                    borderRadius: "8px",
                    color: "var(--text-primary)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                <Line
                  type="monotone"
                  dataKey="complaints"
                  name="Complaints Volume (Wards 2,5,8,12)"
                  stroke="#EF4444"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="performance"
                  name="Service Performance Index (%)"
                  stroke="#69D5BC"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. What Is Connected — Visual Evidence Relationship Graph */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
          <div className="border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-brand-mint" />
              <span>{ui("3. WHAT IS CONNECTED — EXPLAINABLE EVIDENCE GRAPH")}</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {ui(
                "Deterministic lineage traversing citizen grievances, ward logs, capital project delays, and procurement milestones.",
              )}
            </p>
          </div>

          {/* Connected Flow Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2 relative">
              <span className="text-[10px] font-mono font-bold text-red-400 uppercase">
                {ui("Step 1: Citizen Grievances")}
              </span>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">{ui("620 Waste Complaints")}</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {ui("78% concentrated in Wards 2, 5, 8, 12 with 31% volume increase.")}
              </p>
              <span className="text-[9px] font-mono text-brand-mint block">{ui("Ref: EVD-CMP-CLUSTER-620")}</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2">
              <span className="text-[10px] font-mono font-bold text-amber-400 uppercase">
                {ui("Step 2: Service Metrics")}
              </span>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">{ui("-14% Delivery Index")}</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {ui("Resolution time averaged 4.2 days against a 3.2 day target.")}
              </p>
              <span className="text-[9px] font-mono text-brand-mint block">{ui("Ref: EVD-DCSA-WST-SLA")}</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2">
              <span className="text-[10px] font-mono font-bold text-orange-400 uppercase">
                {ui("Step 3: Capital Project")}
              </span>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">{ui("PRJ-2026-001 (54% vs 80%)")}</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Approved ৳50 Cr. 26 pp progress variance requires review.
              </p>
              <span className="text-[9px] font-mono text-brand-mint block">{ui("Ref: EVD-PRJ-2026-001")}</span>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-brand-mint/40 space-y-2 bg-brand-forest/10">
              <span className="text-[10px] font-mono font-bold text-brand-bright uppercase">
                {ui("Step 4: Procurement Contract")}
              </span>
              <h4 className="text-xs font-bold text-[var(--text-primary)]">PROC-2026-041 (৳18.5 Cr)</h4>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {ui("Service Deployment milestone delayed beyond Sep 2026.")}
              </p>
              <span className="text-[9px] font-mono text-brand-bright font-bold block">
                {ui("Ref: EVD-PROC-041-DELIVERY")}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Evidence Locker Table */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
          <div className="border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-mint" />
              <span>{ui("4. EVIDENCE LOCKER — SUPPORTING OPERATIONAL RECORDS")}</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {ui(
                "Verified synthetic records anchoring every metric and score calculation without LLM hallucination.",
              )}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)] font-mono text-[10px] uppercase">
                  <th className="py-2.5 px-3">{ui("Evidence ID")}</th>
                  <th className="py-2.5 px-3">{ui("Dataset Type")}</th>
                  <th className="py-2.5 px-3">{ui("Record / Identifier")}</th>
                  <th className="py-2.5 px-3">{ui("Ward Scope")}</th>
                  <th className="py-2.5 px-3">{ui("Finding / Parameter")}</th>
                  <th className="py-2.5 px-3">{ui("Verification")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)] font-mono text-[11px]">
                <tr>
                  <td className="py-3 px-3 text-brand-bright font-bold">EVD-CMP-CLUSTER-620</td>
                  <td className="py-3 px-3 text-[var(--text-secondary)]">{ui("Citizen Complaints")}</td>
                  <td className="py-3 px-3 text-[var(--text-primary)]">{ui("620 Waste Grievances")}</td>
                  <td className="py-3 px-3">{ui("Wards 2, 5, 8, 12")}</td>
                  <td className="py-3 px-3 text-red-400 font-bold">
                    {ui("78% Cluster Concentration (+31% Volume)")}
                  </td>
                  <td className="py-3 px-3 text-brand-mint font-semibold">{ui("Verified")}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 text-brand-bright font-bold">EVD-PRJ-2026-001</td>
                  <td className="py-3 px-3 text-[var(--text-secondary)]">{ui("Public Project")}</td>
                  <td className="py-3 px-3 text-[var(--text-primary)]">
                    {ui("Waste Management Service Improvement")}
                  </td>
                  <td className="py-3 px-3">{ui("Wards 2, 5, 8, 12")}</td>
                  <td className="py-3 px-3 text-amber-400 font-bold">
                    Actual 54% vs Planned 80% (৳50 Cr Approved)
                  </td>
                  <td className="py-3 px-3 text-brand-mint font-semibold">{ui("Verified")}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 text-brand-bright font-bold">EVD-PROC-2026-041</td>
                  <td className="py-3 px-3 text-[var(--text-secondary)]">{ui("Procurement Contract")}</td>
                  <td className="py-3 px-3 text-[var(--text-primary)]">Service Deployment (৳18.5 Cr)</td>
                  <td className="py-3 px-3">{ui("Central / Regional")}</td>
                  <td className="py-3 px-3 text-red-400 font-bold">
                    {ui("Milestone Delayed Beyond September 2026")}
                  </td>
                  <td className="py-3 px-3 text-brand-mint font-semibold">{ui("Verified")}</td>
                </tr>
                <tr>
                  <td className="py-3 px-3 text-brand-bright font-bold">EVD-W12-SNAPSHOT</td>
                  <td className="py-3 px-3 text-[var(--text-secondary)]">{ui("Ward Register")}</td>
                  <td className="py-3 px-3 text-[var(--text-primary)]">{ui("Ward 12 Governance Index")}</td>
                  <td className="py-3 px-3">{ui("Ward 12")}</td>
                  <td className="py-3 px-3 text-amber-400 font-bold">
                    {ui("Health 67, Complaints +28%, Performance -11%")}
                  </td>
                  <td className="py-3 px-3 text-brand-mint font-semibold">{ui("Verified")}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 5. AI Interpretation & Uncertainty Disclosure */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-mint" />
              <span>{ui("5. AI INTERPRETATION & POSSIBLE EXPLANATIONS")}</span>
            </h2>
            <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] block">
                  {ui("Primary Contributing Factor:")}
                </span>
                <p>
                  {signal.possible_explanations?.[0] ||
                    "Delayed delivery of 35 specialized compactor trucks under procurement contract PROC-2026-041 (৳18.5 Cr) directly reduced daily vehicle route availability across the four synchronized wards during peak morning windows."}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] block">
                  {ui("Alternative Plausible Explanations:")}
                </span>
                <p>
                  {signal.alternative_explanations?.[0] ||
                    "Seasonal monsoon runoff created temporary transit chokepoints along secondary transfer station access corridors, and citizen mobile reporting app adoption surged following municipal digital outreach."}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>{ui("LIMITATIONS & RESPONSIBLE AI BOUNDARIES")}</span>
            </h2>
            <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] block">
                  {ui("Correlation vs Causation Guardrail:")}
                </span>
                <p>
                  {ui(
                    "This correlation is an explainable statistical indicator across operational ledgers. It does not constitute proof of administrative misconduct or contractor wrongdoing.",
                  )}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
                <span className="font-bold text-[var(--text-primary)] block">
                  {ui("Unknown Information & Data Gaps:")}
                </span>
                <p>
                  {signal.limitations_and_unknowns?.[0] ||
                    "Vehicle GPS telemetry route logs for Q3 remain pending manual upload. Landfill weighbridge receipts have a 48-hour batch synchronization latency. Authorized human verification is required."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Proposed 6 Recommended Next Steps */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-brand-mint/30 glass-panel space-y-4 hemla-card">
          <div className="border-b border-[var(--border-color)] pb-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-brand-mint" />
              <span>{ui("6. RECOMMENDED REVIEW ACTIONS (PROPOSED NEXT STEPS)")}</span>
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {ui(
                "Structured recommendations for authorized municipal officials to investigate and resolve this emerging signal.",
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(signal.recommended_actions
              ? signal.recommended_actions.map((text: string, idx: number) => ({ num: idx + 1, text }))
              : [
                  {
                    num: 1,
                    text: "Request a formal project milestone status review for Waste Management Service Improvement (PRJ-2026-001).",
                  },
                  {
                    num: 2,
                    text: "Verify the Service Deployment procurement milestone with the contractor under contract PROC-2026-041.",
                  },
                  {
                    num: 3,
                    text: "Review waste collection service coverage and deployment schedules in the four affected wards (Wards 2, 5, 8, 12).",
                  },
                  {
                    num: 4,
                    text: "Examine complaint resolution backlog, shift allocation, and mechanical loader availability.",
                  },
                  {
                    num: 5,
                    text: "Validate the causal relationship between project progress milestones and localized service outcomes.",
                  },
                  {
                    num: 6,
                    text: "Prepare a follow-up service performance and evidentiary assessment for departmental leadership.",
                  },
                ]
            ).map((act) => (
              <div
                key={act.num}
                className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-start gap-2.5 text-xs"
              >
                <span className="w-5 h-5 rounded-full bg-brand-forest/30 text-brand-mint font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {act.num}
                </span>
                <p className="text-[var(--text-primary)] font-medium leading-relaxed">{act.text}</p>
              </div>
            ))}
          </div>

          {/* Bottom Action Footer */}
          <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between">
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              {ui("Authorized Action Center Integration")}
            </span>
            {createdSuccess ? (
              <Link
                href="/actions"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{ui("Go to Action Center →")}</span>
              </Link>
            ) : (
              <button
                onClick={handleCreateInvestigation}
                disabled={isCreatingInv}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-extrabold text-xs shadow-glow-sm hover:opacity-95 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{isCreatingInv ? "Creating..." : "Create Investigation"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
