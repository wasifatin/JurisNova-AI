"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import { useState, useEffect } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

import { useLanguage } from "@/context/LanguageContext";
import {
  MapPin,
  Layers,
  Activity,
  TrendingDown,
  TrendingUp,
  ChevronRight,
  Scale,
  Users,
  Info,
} from "lucide-react";

export default function GovernanceTwinPage() {
  const ui = useUiText();

  const { language } = useLanguage();
  const [wards, setWards] = useState<C.WardList>([]);
  const [selectedWardId, setSelectedWardId] = useState("");
  const [wardSnapshot, setWardSnapshot] = useState<C.WardSnapshot | null>(null);
  const [activeLayer, setActiveLayer] = useState<string>("signals"); // complaints, performance, projects, procurement, signals
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadWards = async () => {
      try {
        setLoading(true);
        const data = await apiFetch<C.WardList>("/governance/twin/wards");
        if (Array.isArray(data)) {
          setWards(data);
          setSelectedWardId((data.find((w) => w.ward_number === 12) ?? data[0]).id);
        }
      } catch {
        setWards([]);
      } finally {
        setLoading(false);
      }
    };
    loadWards();
  }, []);

  useEffect(() => {
    if (!selectedWardId) return;
    const loadSnapshot = async () => {
      try {
        const snap = await apiFetch<C.WardSnapshot>(`/governance/twin/wards/${selectedWardId}`);
        if (snap && snap.ward) {
          setWardSnapshot(snap);
        } else {
          setWardSnapshot(null);
        }
      } catch {
        setWardSnapshot(null);
      }
    };
    loadSnapshot();
  }, [selectedWardId]);

  const selectedWard = wards.find((w) => w.id === selectedWardId);
  if (!selectedWard)
    return (
      <>
        <p>{loading ? "Loading…" : "No wards available"}</p>
      </>
    );

  const getWardColor = (w: C.WardList[number]) => {
    if (activeLayer === "signals") {
      if (w.active_signals_count >= 2) return "fill-red-500/25 stroke-red-500 hover:fill-red-500/40";
      if (w.active_signals_count === 1) return "fill-amber-500/20 stroke-amber-500 hover:fill-amber-500/35";
      return "fill-emerald-500/15 stroke-emerald-500/40 hover:fill-emerald-500/30";
    }
    if (activeLayer === "complaints") {
      if (w.complaint_growth_delta >= 25) return "fill-red-500/30 stroke-red-500";
      if (w.complaint_growth_delta > 5) return "fill-amber-500/25 stroke-amber-500";
      return "fill-emerald-500/15 stroke-emerald-500/40";
    }
    if (activeLayer === "performance") {
      if (w.service_performance_delta <= -10) return "fill-red-500/30 stroke-red-500";
      if (w.service_performance_delta < 0) return "fill-amber-500/20 stroke-amber-500";
      return "fill-emerald-500/20 stroke-brand-bright";
    }
    if (activeLayer === "projects") {
      if (w.delayed_projects_count >= 2) return "fill-orange-500/25 stroke-orange-500 hover:fill-orange-500/40";
      if (w.delayed_projects_count === 1) return "fill-amber-500/20 stroke-amber-500 hover:fill-amber-500/35";
      return "fill-emerald-500/15 stroke-emerald-500/40 hover:fill-emerald-500/30";
    }
    if (activeLayer === "procurement") {
      if (w.is_anomaly_ward) return "fill-amber-500/25 stroke-amber-500 hover:fill-amber-500/40";
      if (w.delayed_projects_count >= 1) return "fill-cyan-500/15 stroke-cyan-500/60 hover:fill-cyan-500/30";
      return "fill-emerald-500/15 stroke-emerald-500/40 hover:fill-emerald-500/30";
    }
    return "fill-[var(--bg-elevated)] stroke-[var(--border-color)]";
  };

  return (
    <>
      <div className="space-y-6 animate-fade-slide-up">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-brand-forest/20 text-brand-mint border border-brand-mint/30">
                <MapPin className="w-5 h-5 text-brand-bright" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    {language === "bn" ? "ঢাকা সিটি সুশাসন ডিজিটাল টুইন" : "Dhaka Municipal Governance Twin"}
                  </h1>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {language === "bn"
                    ? "১২টি ওয়ার্ডের ইন্টারেক্টিভ পরিচালনা প্ল্যাটফর্ম • নাগরিক অভিযোগ, প্রকল্প অগ্রগতি ও চুক্তি পর্যালোচনা"
                    : "12-Ward Interactive Operational Surface • Cross-correlating Citizen Grievances, Project Progress & Procurement Milestones"}
                </p>
              </div>
            </div>
          </div>

          {/* Layer Selector */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] overflow-x-auto">
            {[
              { id: "signals", label: "Signals", icon: Activity },
              { id: "complaints", label: "Complaints", icon: Users },
              { id: "performance", label: "Performance", icon: TrendingUp },
              { id: "projects", label: "Projects", icon: Layers },
              { id: "procurement", label: "Procurement", icon: Scale },
            ].map((layer) => {
              const Icon = layer.icon;
              const isActive = activeLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  onClick={() => setActiveLayer(layer.id)}
                  className={`flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-brand-emerald text-dark-bg font-bold shadow-glow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{layer.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Synthetic Data Disclaimer Banner */}
        <div className="flex flex-wrap items-center gap-2.5 p-3 rounded-xl bg-brand-forest/15 border border-brand-mint/30 text-xs text-[var(--text-secondary)]">
          <Info className="w-4 h-4 text-brand-mint shrink-0" />
          <span>
            <strong>{ui("SYNTHETIC SERVICE-AREA VISUALIZATION:")}</strong>{" "}
            {ui(
              "This map represents an illustrative, stylized Dhaka service-area layout created for the GovernanceIQ challenge. Boundaries and service datasets are synthetic models and do not represent official administrative GIS borders or actual citizen grievances.",
            )}
          </span>
        </div>

        {/* Main Twin Grid: Map (Left 7 Cols) + Snapshot Slide-Over (Right 5 Cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive SVG Dhaka Service Area Map */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel hemla-card space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <h2 className="text-sm font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-2">
                <Layers className="w-4 h-4 text-brand-mint" />
                <span>
                  {ui("Active Layer:")} {activeLayer.toUpperCase()} {ui("MAP VIEW")}
                </span>
              </h2>
              <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                {ui("Click any Ward cell to inspect")}
              </span>
            </div>

            {/* Stylized SVG Map */}
            <div className="relative w-full aspect-[4/3] bg-dark-bg/60 rounded-xl border border-[var(--border-color)]/60 p-4 flex items-center justify-center overflow-hidden">
              <svg viewBox="25 25 530 375" className="w-full h-full select-none">
                <defs>
                  <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(134,250,175,0.05)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect x="25" y="25" width="530" height="375" fill="url(#grid)" />

                {/* Draw 12 Ward Polygonal Grid Tiles */}
                {wards.map((w) => {
                  const x = w.coordinates?.x || ((w.ward_number - 1) % 4) * 115 + 25;
                  const y = w.coordinates?.y || Math.floor((w.ward_number - 1) / 4) * 105 + 25;
                  const isSelected = selectedWardId === w.id;
                  const isHero = w.ward_number === 12;

                  return (
                    <g
                      key={w.id}
                      onClick={() => setSelectedWardId(w.id)}
                      className="cursor-pointer group transition-all duration-300"
                    >
                      <rect
                        x={x}
                        y={y}
                        width="100"
                        height="85"
                        rx="12"
                        className={`transition-all duration-200 ${getWardColor(w)} ${
                          isSelected ? "stroke-brand-bright stroke-[2.5px] shadow-glow-sm" : "stroke-1"
                        }`}
                      />

                      {/* Ward Number Tag */}
                      <text
                        x={x + 12}
                        y={y + 24}
                        className="text-[12px] font-mono font-bold fill-[var(--text-primary)]"
                      >
                        W-{w.ward_number}
                      </text>

                      {/* Status indicator pill */}
                      {w.is_anomaly_ward && (
                        <circle cx={x + 85} cy={y + 18} r="4" className="fill-red-500 animate-pulse" />
                      )}

                      {/* Ward Subtext */}
                      <text
                        x={x + 12}
                        y={y + 45}
                        className="text-[9px] font-sans fill-[var(--text-secondary)] opacity-90"
                      >
                        {ui("Health:")} {w.health_score}
                      </text>

                      <text
                        x={x + 12}
                        y={y + 62}
                        className={`text-[9px] font-mono font-semibold ${
                          w.complaint_growth_delta > 10 ? "fill-red-400" : "fill-brand-mint"
                        }`}
                      >
                        {w.complaint_growth_delta > 0
                          ? `+${w.complaint_growth_delta}%`
                          : `${w.complaint_growth_delta}%`}{" "}
                        {ui("cmp")}
                      </text>

                      {isHero && (
                        <text x={x + 12} y={y + 76} className="text-[8px] font-mono font-bold fill-brand-bright">
                          {ui("• HERO FOCUS")}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Map Legend */}
            <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-[var(--text-secondary)] pt-2 border-t border-[var(--border-color)]">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-red-500/80" /> {ui("Critical Anomaly (W2, W5, W8, W12)")}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-500/80" /> {ui("Review Required")}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-500/80" /> {ui("Operational Baseline")}
              </span>
            </div>
          </div>

          {/* Right Slide-Over Panel: Ward Snapshot */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel hemla-card space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-brand-mint uppercase tracking-wider">
                  {ui("Ward Governance Snapshot")}
                </span>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {selectedWard?.name || "Ward 12 - Mirpur South & Kafrul"}
                </h3>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-[var(--text-primary)]">
                {selectedWard?.geographic_zone || "Zone 12"}
              </span>
            </div>

            {/* Core Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                <span className="text-[10px] text-[var(--text-secondary)]">{ui("Governance Health")}</span>
                <p
                  className={`text-2xl font-black mt-0.5 ${
                    selectedWard?.health_score < 70 ? "text-amber-400" : "text-brand-bright"
                  }`}
                >
                  {selectedWard?.health_score}
                </p>
                <span className="text-[9px] text-[var(--text-secondary)] font-mono">{ui("out of 100")}</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                <span className="text-[10px] text-[var(--text-secondary)]">{ui("Service Performance")}</span>
                {(() => {
                  const perf = selectedWard?.service_performance_delta;
                  return (
                    <>
                      <p
                        className={`text-2xl font-black mt-0.5 ${perf < 0 ? "text-red-400" : "text-brand-bright"}`}
                      >
                        {perf > 0 ? `+${perf}%` : `${perf}%`}
                      </p>
                      <span
                        className={`text-[9px] font-mono flex items-center justify-center gap-0.5 ${perf < 0 ? "text-red-400" : "text-brand-mint"}`}
                      >
                        {perf < 0 ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                        {perf < 0 ? "Service Drop" : "On Baseline"}
                      </span>
                    </>
                  );
                })()}
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                <span className="text-[10px] text-[var(--text-secondary)]">{ui("Complaints Growth")}</span>
                {(() => {
                  const cmp = selectedWard?.complaint_growth_delta;
                  return (
                    <p className={`text-2xl font-black mt-0.5 ${cmp > 10 ? "text-amber-400" : "text-brand-mint"}`}>
                      {cmp > 0 ? `+${cmp}%` : `${cmp}%`}
                    </p>
                  );
                })()}
                <span className="text-[9px] text-amber-400 font-mono">{ui("Vs Q3 Baseline")}</span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                <span className="text-[10px] text-[var(--text-secondary)]">{ui("Delayed Projects")}</span>
                <p className="text-2xl font-black text-[var(--text-primary)] mt-0.5">
                  {selectedWard?.delayed_projects_count}
                </p>
                <span className="text-[9px] text-[var(--text-secondary)] font-mono">{ui("Requiring Review")}</span>
              </div>
            </div>

            {/* Active Governance Signals for this Ward */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-brand-mint" />
                  <span>
                    {ui("Active Governance Signals (")}
                    {wardSnapshot?.signals?.length ?? selectedWard?.active_signals_count})
                  </span>
                </span>
              </div>

              {(wardSnapshot?.signals ? wardSnapshot.signals : []).map((sig) => (
                <Link
                  key={sig.id}
                  href={`/signals/${sig.id}`}
                  className="p-3 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)]/80 border border-brand-mint/30 hover:border-brand-mint flex items-center justify-between gap-2 text-xs transition-all block group"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold text-brand-bright">{sig.signal_code}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 font-bold">
                        {ui("Score:")} {sig.risk_score}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-brand-forest/30 text-brand-mint">
                        {ui("Conf:")} {sig.ai_confidence}%
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-brand-bright transition-colors line-clamp-1">
                      {sig.title}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-brand-mint group-hover:translate-x-0.5 transition-transform shrink-0" />
                </Link>
              ))}
              {(!wardSnapshot?.signals || wardSnapshot.signals.length === 0) && (
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  {ui("No critical governance anomalies active in this ward.")}
                </div>
              )}
            </div>

            {/* Related Capital Projects */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--text-primary)] flex flex-wrap items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-brand-mint" />
                <span>
                  {ui("Associated Capital Projects (")}
                  {wardSnapshot?.projects?.length ?? 0})
                </span>
              </span>
              {(wardSnapshot?.projects ? wardSnapshot.projects.slice(0, 2) : []).map((prj) => {
                const isDelayed = prj.status === "Delayed" || prj.status === "Requires Review";
                const variancePp = Math.round(
                  (prj.planned_physical_progress || 0) - (prj.actual_physical_progress || 0),
                );
                return (
                  <div
                    key={prj.id}
                    className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text-primary)] line-clamp-1">{prj.name}</span>
                      <span
                        className={`text-[10px] font-mono font-bold shrink-0 ${isDelayed ? "text-red-400" : "text-brand-mint"}`}
                      >
                        <InterfaceLabel value={prj.status} />
                      </span>
                    </div>
                    <div className="w-full bg-dark-bg/60 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isDelayed ? "bg-amber-500" : "bg-brand-emerald"}`}
                        style={{ width: `${prj.actual_physical_progress || 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                      <span>
                        {ui("Planned:")} {prj.planned_physical_progress}%
                      </span>
                      <span>
                        {ui("Actual:")} {prj.actual_physical_progress}
                        {ui("% (Variance:")} {variancePp > 0 ? `-${variancePp}` : `+${Math.abs(variancePp)}`}{" "}
                        {ui("pp)")}
                      </span>
                    </div>
                  </div>
                );
              })}
              {(!wardSnapshot?.projects || wardSnapshot.projects.length === 0) && (
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)]">
                  {ui("No active capital projects assigned to this ward.")}
                </div>
              )}
            </div>

            {/* Direct CTA */}
            <Link
              href={`/signals/${wardSnapshot?.signals?.[0]?.id || "sig-gov-2026-001"}`}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all text-center"
            >
              <Activity className="w-4 h-4" />
              <span>
                {wardSnapshot?.signals?.[0]
                  ? `Inspect ${wardSnapshot.signals[0].signal_code} →`
                  : "Inspect Correlated Hero Signal →"}
              </span>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
