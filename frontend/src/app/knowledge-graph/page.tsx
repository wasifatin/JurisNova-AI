"use client";
import { useLanguage } from "@/context/LanguageContext";
import { useUiText, InterfaceLabel } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { GitFork, RefreshCw, ShieldCheck, Sparkles, Filter, ArrowRight } from "lucide-react";

const NODE_COLORS: Record<string, string> = {
  Regulation: "border-emerald-400/50 bg-emerald-950/30 text-emerald-300",
  Obligation: "border-teal-400/50 bg-teal-950/30 text-teal-300",
  Organization: "border-sky-400/50 bg-sky-950/30 text-sky-300",
  Policy: "border-cyan-400/50 bg-cyan-950/30 text-cyan-300",
  Evidence: "border-green-400/50 bg-green-950/30 text-green-300",
  Finding: "border-amber-400/50 bg-amber-950/30 text-amber-300",
  Risk: "border-rose-400/50 bg-rose-950/30 text-rose-300",
  Remediation: "border-indigo-400/50 bg-indigo-950/30 text-indigo-300",
};

export default function KnowledgeGraphPage() {
  const ui = useUiText();
  const { language } = useLanguage();
  const translate = (en: string, bn: string) => (language === "bn" ? bn : en);
  const nodeLabel = (type: string) =>
    language === "bn"
      ? ((
          {
            Regulation: "বিধিমালা",
            Obligation: "বাধ্যবাধকতা",
            Organization: "প্রতিষ্ঠান",
            Policy: "নীতিমালা",
            Evidence: "প্রমাণ",
            Finding: "ফলাফল",
            Risk: "ঝুঁকি",
            Remediation: "সংশোধনমূলক ব্যবস্থা",
          } as Record<string, string>
        )[type] ?? type)
      : type;

  const [graph, setGraph] = useState<C.Graph | null>(null);
  const [nodeTypeFilter, setNodeTypeFilter] = useState<string>("ALL");
  const [provFilter, setProvFilter] = useState<string>("ALL");
  const [selectedNode, setSelectedNode] = useState<C.Graph["nodes"][number] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);

  const loadGraph = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (nodeTypeFilter !== "ALL") params.set("node_type", nodeTypeFilter);
      if (provFilter !== "ALL") params.set("provenance", provFilter);
      const data = await apiFetch<C.Graph>(
        `/knowledge-graph${params.toString() ? `?${params.toString()}` : ""}`,
      );
      setGraph(data);
      setSelectedNode((prev) => data.nodes.find((n) => n.id === prev?.id) ?? data.nodes[0] ?? null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [nodeTypeFilter, provFilter]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await apiFetch<unknown>("/knowledge-graph/sync", { method: "POST" });
      await loadGraph();
    } finally {
      setSyncing(false);
    }
  };

  const nodesMap = new Map<string, C.Graph["nodes"][number]>((graph?.nodes || []).map((n) => [n.id, n]));
  const connectedEdges = selectedNode
    ? (graph?.edges || []).filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
    : [];

  return (
    <>
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <GitFork className="w-5 h-5 text-brand-bright" />
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {ui("Evidence map")}
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Provenance-preserving legal graph: Regulation → Obligation → Policy → Evidence → Finding → Risk → Remediation.",
              )}
            </p>
          </div>

          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-emerald/20 hover:bg-brand-emerald/30 border border-brand-mint/30 text-brand-mint text-xs font-bold self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>
              {syncing
                ? translate("Synchronizing...", "হালনাগাদ হচ্ছে…")
                : translate("Sync Knowledge Graph", "জ্ঞানচিত্র হালনাগাদ করুন")}
            </span>
          </button>
        </div>

        {/* Summary & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <p className="text-[11px] text-[var(--text-secondary)]">{ui("Total Entities (Nodes)")}</p>
            <p className="text-xl font-bold text-[var(--text-primary)]">{graph?.summary?.total_nodes ?? 0}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <p className="text-[11px] text-[var(--text-secondary)]">{ui("Total Relationships (Edges)")}</p>
            <p className="text-xl font-bold text-[var(--text-primary)]">{graph?.summary?.total_edges ?? 0}</p>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-emerald-500/30">
            <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> {ui("Verified Relationships")}
            </p>
            <p className="text-xl font-bold text-[var(--text-primary)]">
              {graph?.summary?.verified_edges ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-amber-500/30">
            <p className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> {ui("AI-Inferred Relationships")}
            </p>
            <p className="text-xl font-bold text-[var(--text-primary)]">
              {graph?.summary?.ai_inferred_edges ?? 0}
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
          <Filter className="w-4 h-4 text-brand-mint" />
          <select
            value={nodeTypeFilter}
            onChange={(e) => setNodeTypeFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">{ui("All Entity Types")}</option>
            {[
              "Regulation",
              "Obligation",
              "Organization",
              "Policy",
              "Evidence",
              "Finding",
              "Risk",
              "Remediation",
            ].map((t) => (
              <option key={t} value={t}>
                {nodeLabel(t)}
              </option>
            ))}
          </select>

          <select
            value={provFilter}
            onChange={(e) => setProvFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">{ui("All Provenance Tiers")}</option>
            <option value="verified">{ui("Verified Only")}</option>
            <option value="ai_inferred">{ui("AI-Inferred Only")}</option>
          </select>
        </div>

        {/* Interactive Node List + Provenance Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint">
              {ui("Knowledge Graph Nodes (")}
              {graph?.nodes?.length || 0})
            </h2>
            {loading ? (
              <p className="text-xs text-[var(--text-secondary)]">
                {ui("Loading Justice Knowledge Graph...")}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
                {(graph?.nodes || []).map((n) => {
                  const active = selectedNode?.id === n.id;
                  const badgeStyle =
                    NODE_COLORS[n.node_type] || "border-[var(--border-color)] bg-[var(--bg-elevated)]";
                  return (
                    <button
                      key={n.id}
                      onClick={() => setSelectedNode(n)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        active
                          ? "border-brand-bright ring-1 ring-brand-bright/40 bg-brand-emerald/10"
                          : "border-[var(--border-color)] bg-[var(--bg-elevated)] hover:border-brand-mint/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle}`}>
                          {nodeLabel(n.node_type)}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                            n.provenance === "verified"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {n.provenance === "verified"
                            ? ui("Verified")
                            : translate("AI-Inferred", "এআই অনুমিত")}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2">
                        {n.label}
                      </p>
                      {n.jurisdiction && (
                        <p className="text-[10px] text-[var(--text-secondary)] mt-1">
                          {ui("Jurisdiction:")} {n.jurisdiction}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint">
              {ui("Entity Provenance & Relationship Inspector")}
            </h2>
            {selectedNode ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-brand-bright">
                      {nodeLabel(selectedNode.node_type)}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                      {ui("Provenance:")} <InterfaceLabel value={selectedNode.provenance} />
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">{selectedNode.label}</h3>
                  {selectedNode.label_bn && (
                    <p className="text-xs text-[var(--text-secondary)]">{selectedNode.label_bn}</p>
                  )}
                  <div className="text-[11px] text-[var(--text-secondary)] space-y-0.5 pt-1">
                    {selectedNode.jurisdiction && (
                      <div>
                        {ui("Jurisdiction:")} {selectedNode.jurisdiction}
                      </div>
                    )}
                    {selectedNode.authority_tier && (
                      <div>
                        {ui("Authority Tier:")} {selectedNode.authority_tier}
                      </div>
                    )}
                    {selectedNode.source_ref && (
                      <div>
                        {ui("Source Ref:")} {selectedNode.source_ref}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase text-[var(--text-secondary)]">
                    {ui("Connected Edges (")}
                    {connectedEdges.length})
                  </p>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {connectedEdges.map((e) => {
                      const src = nodesMap.get(e.source);
                      const tgt = nodesMap.get(e.target);
                      return (
                        <div
                          key={e.id}
                          className={`p-3 rounded-xl border text-xs ${
                            e.provenance === "verified"
                              ? "border-emerald-500/30 bg-emerald-950/15"
                              : "border-amber-500/30 border-dashed bg-amber-950/10"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono text-[10px] font-bold text-brand-bright">
                              {e.relation_type}
                            </span>
                            <span className="text-[10px] font-semibold">
                              {e.provenance === "verified"
                                ? ui("Verified")
                                : `${translate("AI-Inferred", "এআই অনুমিত")} (${Math.round((e.confidence ?? 0) * 100)}%)`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-primary)]">
                            <span className="truncate max-w-[140px]">{src?.label || e.source}</span>
                            <ArrowRight className="w-3 h-3 shrink-0 text-brand-mint" />
                            <span className="truncate max-w-[140px]">{tgt?.label || e.target}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                {ui("Select a node to inspect its provenance and relationships.")}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
