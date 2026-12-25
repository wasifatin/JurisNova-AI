"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { Search, Scale, Globe, AlertTriangle, ExternalLink, Sparkles, Languages, ShieldCheck } from "lucide-react";

const JURISDICTIONS = ["All", "Bangladesh", "European Union", "United Kingdom", "United States", "Global"];

const AUTHORITY_BADGES: Record<string, string> = {
  binding_legislation: "Binding Legislation",
  regulation: "Mandatory Regulation",
  government_circular: "Central Bank / Govt Circular",
  official_guidance: "Official Guidance",
  secondary_commentary: "Secondary Commentary",
};

export default function RegulatoryHubPage() {
  const ui = useUiText();

  const [sources, setSources] = useState<C.RegulatorySource[]>([]);
  const [requirements, setRequirements] = useState<C.Requirement[]>([]);
  const [conflicts, setConflicts] = useState<C.Conflicts>([]);
  const [selectedJurisdiction, setSelectedJurisdiction] = useState<string>("All");
  const [selectedSourceId, setSelectedSourceId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showBangla, setShowBangla] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const loadHubData = async (jur: string = "All") => {
    setLoading(true);
    try {
      const jurParam = jur !== "All" ? `?jurisdiction=${encodeURIComponent(jur)}` : "";
      const [srcData, conflictData] = await Promise.all([
        apiFetch<C.RegulatorySource[]>(`/regulatory/sources${jurParam}`),
        apiFetch<C.Conflicts>(`/regulatory/conflicts${jurParam}`),
      ]);
      const list = Array.isArray(srcData) ? srcData : [];
      setSources(list);
      setConflicts(Array.isArray(conflictData) ? conflictData : []);

      if (list.length > 0) {
        setSelectedSourceId(list[0].id);
        const reqData = await apiFetch<C.Requirement[]>(`/regulatory/requirements?source_id=${list[0].id}`);
        setRequirements(Array.isArray(reqData) ? reqData : []);
      } else {
        setSelectedSourceId("");
        setRequirements([]);
      }
    } catch (err) {
      console.warn("Failed to load regulatory hub:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHubData(selectedJurisdiction);
  }, [selectedJurisdiction]);

  const handleSourceSelect = async (sourceId: string) => {
    setSelectedSourceId(sourceId);
    try {
      const reqData = await apiFetch<C.Requirement[]>(`/regulatory/requirements?source_id=${sourceId}`);
      setRequirements(Array.isArray(reqData) ? reqData : []);
    } catch (err) {
      console.warn("Failed to fetch requirements for source:", err);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      if (selectedSourceId) handleSourceSelect(selectedSourceId);
      return;
    }
    try {
      const results = await apiFetch<C.Requirement[]>("/regulatory/requirements/search", {
        method: "POST",
        body: JSON.stringify({
          query: searchQuery,
          jurisdiction: selectedJurisdiction === "All" ? null : selectedJurisdiction,
        }),
      });
      setRequirements(Array.isArray(results) ? results : []);
    } catch (err) {
      console.warn("Search failed:", err);
    }
  };

  const activeSource = sources.find((s) => s.id === selectedSourceId) || sources[0];

  return (
    <>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {ui("Laws and regulations")}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Multi-Jurisdiction Legal Registry: Bangladesh, European Union, United Kingdom, United States & ISO Standards.",
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowBangla((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                showBangla
                  ? "bg-brand-emerald/20 border-brand-mint text-brand-mint"
                  : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-secondary)]"
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{showBangla ? "Showing EN + বাংলা (Unofficial)" : "Show বাংলা Translations"}</span>
            </button>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/20 flex items-center gap-1.5 font-mono">
              <Sparkles className="w-3.5 h-3.5 text-brand-mint" />
              <span>{ui("Authority-Tagged")}</span>
            </span>
          </div>
        </div>

        {/* Jurisdiction Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {JURISDICTIONS.map((jur) => (
            <button
              key={jur}
              onClick={() => setSelectedJurisdiction(jur)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                selectedJurisdiction === jur
                  ? "bg-brand-emerald/20 border-brand-mint text-brand-mint shadow-sm"
                  : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-brand-mint/30"
              }`}
            >
              {jur}
            </button>
          ))}
        </div>

        {/* Sources Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {sources.map((src) => {
            const isSelected = src.id === selectedSourceId;
            return (
              <button
                key={src.id}
                onClick={() => handleSourceSelect(src.id)}
                className={`p-4 rounded-xl border text-left transition-all hemla-card ${
                  isSelected
                    ? "bg-brand-emerald/15 border-brand-mint shadow-glow-sm"
                    : "bg-[var(--bg-card)] border-[var(--border-color)] hover:border-brand-mint/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-brand-mint border border-brand-mint/20">
                    {src.code}
                  </span>
                  <span className="text-[10px] text-[var(--text-secondary)] font-medium">{src.jurisdiction}</span>
                </div>
                <h3 className="text-xs font-bold text-[var(--text-primary)] mb-1 leading-snug">{src.title}</h3>
                <div className="flex items-center justify-between text-[10px] text-brand-mint/90 mb-1.5 font-mono">
                  <span>{AUTHORITY_BADGES[src.source_authority_tier ?? ""] || "Regulatory Source"}</span>
                  <span>{src.freshness_status || "Current"}</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">{src.description}</p>
              </button>
            );
          })}
        </div>

        {/* Cross-Jurisdiction Conflict Alerts */}
        {conflicts.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Scale className="w-4 h-4" />
              <span>
                {ui("Cross-Jurisdiction Legal Conflict Registry (")}
                {conflicts.length})
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {conflicts.map((cf) => (
                <div
                  key={cf.conflict_code}
                  className="p-3 rounded-xl bg-[var(--bg-card)] border border-amber-500/20 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-amber-400">{cf.conflict_code}</span>
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {cf.jurisdiction_a} ({cf.req_code_a}) ↔ {cf.jurisdiction_b} ({cf.req_code_b})
                    </span>
                  </div>
                  <p className="font-semibold text-[var(--text-primary)]">{cf.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">{cf.legal_resolution_note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Selected Framework Banner */}
        {activeSource && (
          <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel hemla-card">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Globe className="w-4 h-4 text-brand-mint" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">{activeSource.title}</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  {AUTHORITY_BADGES[activeSource.source_authority_tier ?? ""] ||
                    activeSource.source_authority_tier}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {ui("Issuing Authority:")}{" "}
                <span className="text-[var(--text-primary)] font-semibold">{activeSource.issuing_authority}</span>{" "}
                {ui("• Effective:")} {activeSource.effective_date} {ui("• Verified:")}{" "}
                {activeSource.last_verified_at ?? "Not recorded"}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeSource.official_url && (
                <a
                  href={activeSource.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-brand-mint hover:underline flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)]"
                >
                  <span>{ui("Official Source")}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <span className="text-xs font-mono font-bold text-brand-mint px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-brand-mint/20">
                {requirements.length} {ui("Obligations")}
              </span>
            </div>
          </div>
        )}

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui(
                "Search regulatory clauses across jurisdictions (e.g. 'log retention', 'MFA', '72 hours', 'erasure')...",
              )}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-brand-mint/40 text-xs font-bold text-[var(--text-primary)] transition-all"
          >
            {ui("Search")}
          </button>
        </form>

        {/* Requirements List */}
        {loading ? (
          <p className="text-xs text-[var(--text-secondary)]">{ui("Loading multi-jurisdiction registry...")}</p>
        ) : (
          <div className="space-y-3">
            {requirements.map((req) => (
              <div
                key={req.id}
                className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3 hover:border-brand-mint/30 transition-all hemla-card"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-brand-bright bg-brand-forest/20 px-2.5 py-0.5 rounded border border-brand-mint/20">
                      {req.req_code}
                    </span>
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">{req.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {req.jurisdiction && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-brand-mint border border-[var(--border-color)]">
                        {req.jurisdiction}
                      </span>
                    )}
                    <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-mono border border-[var(--border-color)]">
                      {req.domain || "Statutory Baseline"}
                    </span>
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-color)]">
                  {req.description || req.full_text}
                </div>

                {showBangla && req.description_bn && (
                  <div className="p-3.5 rounded-xl bg-brand-forest/10 border border-brand-mint/25 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-brand-mint">
                      <span>{req.title_bn || "বাংলা অনুবাদ"}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {req.is_official_translation
                          ? "Official Translation"
                          : "Unofficial Translation — Original Text Authoritative"}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{req.description_bn}</p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-brand-mint" />
                    {ui("Section:")} {req.section_ref || req.req_code} {ui("• Effective:")}{" "}
                    {req.effective_date || "Current"}
                  </span>
                  <span className="flex items-center gap-1 text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {ui("Severity:")} <InterfaceLabel value={req.severity} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
