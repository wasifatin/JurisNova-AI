"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  PlugZap,
  Server,
  ShieldCheck,
  Terminal,
  Database,
  Sparkles,
  Play,
  KeyRound,
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Copy,
} from "lucide-react";

const TOOL_PRESETS: Record<string, string> = {
  search_legal_evidence: JSON.stringify(
    {
      query: "mandatory WORM audit log retention 7 years",
      jurisdiction: "Bangladesh",
      source_type: "all",
      top_k: 4,
    },
    null,
    2,
  ),
  verify_legal_citation: JSON.stringify(
    {
      citation_text: "archived in write-once-read-many (WORM) storage for a minimum duration of seven (7) years",
      req_code: "",
    },
    null,
    2,
  ),
  get_regulatory_requirements: JSON.stringify(
    { jurisdiction: "United Kingdom", source_code: "", domain: "" },
    null,
    2,
  ),
  analyze_compliance_gap: JSON.stringify(
    {
      policy_text: "All administrative consoles enforce hardware FIDO2 WebAuthn MFA; SMS MFA is prohibited.",
      req_code: "BB-ICT-4.1",
      jurisdiction: "Bangladesh",
    },
    null,
    2,
  ),
  assess_legal_risk: JSON.stringify(
    {
      finding_summary: "Missing automated GDPR Art 17 erasure pipeline",
      compliance_status: "Missing",
      regulatory_severity: "Critical",
    },
    null,
    2,
  ),
  generate_remediation_plan: JSON.stringify(
    {
      affected_requirement: "GDPR-Art17",
      supporting_evidence: "Manual DB erasure only",
      severity: "Critical",
      gap_summary: "No automated microservice deletion",
    },
    null,
    2,
  ),
  verify_ai_finding: JSON.stringify(
    {
      finding_claim: "Financial logs retained 7 years in WORM storage",
      cited_excerpt: "archived in write-once-read-many (WORM) storage for a minimum duration of seven (7) years",
      req_code: "BB-ICT-3.2",
      claimed_jurisdiction: "Bangladesh",
    },
    null,
    2,
  ),
  run_evaluation_benchmark: JSON.stringify({}, null, 2),
  get_evaluation_metrics: JSON.stringify({}, null, 2),
};

export default function MCPExplorerPage() {
  const ui = useUiText();

  const [statusData, setStatusData] = useState<C.ServerStatus | null>(null);
  const [discovery, setDiscovery] = useState<C.Discovery | null>(null);
  const [history, setHistory] = useState<C.HistoryList>([]);
  const [keys, setKeys] = useState<C.KeyList>([]);
  const [selectedTool, setSelectedTool] = useState<string>("search_legal_evidence");
  const [toolArgsText, setToolArgsText] = useState<string>(TOOL_PRESETS.search_legal_evidence);
  const [toolOutput, setToolOutput] = useState<C.ToolOutput | null>(null);
  const [invoking, setInvoking] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [newKeyName, setNewKeyName] = useState<string>("");
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [st, disc, hist] = await Promise.all([
        apiFetch<C.ServerStatus>("/mcp/status"),
        apiFetch<C.Discovery>("/mcp/discover"),
        apiFetch<C.HistoryList>("/mcp/history?limit=25"),
      ]);
      setStatusData(st);
      setDiscovery(disc);
      setHistory(Array.isArray(hist) ? hist : []);
      try {
        const keyList = await apiFetch<C.KeyList>("/mcp/keys");
        setKeys(Array.isArray(keyList) ? keyList : []);
      } catch {
        setKeys([]);
      }
    } catch (err) {
      setErrorMsg((err instanceof Error ? err.message : "") || "Unable to connect to JurisNova MCP Explorer API");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectTool = (name: string) => {
    setSelectedTool(name);
    setToolArgsText(TOOL_PRESETS[name] || "{}");
    setToolOutput(null);
  };

  const handleInvokeTool = async () => {
    setInvoking(true);
    setErrorMsg(null);
    try {
      const parsedArgs = JSON.parse(toolArgsText || "{}");
      const res = await apiFetch<C.ToolOutput>("/mcp/invoke", {
        method: "POST",
        body: JSON.stringify({ tool_name: selectedTool, arguments: parsedArgs }),
      });
      setToolOutput(res);
      const [st, hist] = await Promise.all([
        apiFetch<C.ServerStatus>("/mcp/status"),
        apiFetch<C.HistoryList>("/mcp/history?limit=25"),
      ]);
      setStatusData(st);
      setHistory(Array.isArray(hist) ? hist : []);
    } catch (err) {
      setErrorMsg((err instanceof Error ? err.message : "") || "Tool invocation failed");
    } finally {
      setInvoking(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    try {
      const res = await apiFetch<{ api_key: string }>("/mcp/keys", {
        method: "POST",
        body: JSON.stringify({ name: newKeyName.trim(), scopes: ["mcp:read", "mcp:analyze", "mcp:evaluate"] }),
      });
      setCreatedRawKey(res.api_key);
      setNewKeyName("");
      const keyList = await apiFetch<C.KeyList>("/mcp/keys");
      setKeys(Array.isArray(keyList) ? keyList : []);
    } catch (err) {
      setErrorMsg((err instanceof Error ? err.message : "") || "Failed to generate MCP API key");
    }
  };

  return (
    <>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-5">
          <div>
            <div className="flex items-center gap-2">
              <PlugZap className="w-5 h-5 text-brand-bright" />
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {ui("MCP connections")}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand-emerald/20 text-brand-mint border border-brand-mint/30">
                {ui("OFFICIAL MCP SDK • STREAMABLE HTTP")}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Live interoperability hub: capability discovery, interactive tool invocation, resource registry, security diagnostics, and scoped API keys.",
              )}
            </p>
          </div>
          <button
            onClick={loadAll}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-brand-mint/40 text-xs font-semibold text-[var(--text-primary)] self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand-mint ${loading ? "animate-spin" : ""}`} />
            <span>{ui("Refresh Telemetry")}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>{ui("Server Status")}</span>
              <Server className="w-4 h-4 text-brand-bright" />
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${statusData?.status === "online" ? "bg-brand-bright animate-pulse" : "bg-amber-400"}`}
              />
              <span className="text-lg font-bold text-[var(--text-primary)] uppercase">
                {statusData?.status || "Checking..."}
              </span>
            </div>
            <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-1 truncate">
              {ui("Endpoint:")} {statusData?.endpoint || "/mcp"} • {statusData?.transport || "Streamable HTTP"}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>{ui("Discovered Capabilities")}</span>
              <Sparkles className="w-4 h-4 text-brand-mint" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)]">
              {discovery?.tools?.length ?? statusData?.tools_count ?? "—"} {ui("Tools •")}{" "}
              {discovery?.resources?.length ?? statusData?.resources_count ?? "—"} {ui("Resources")}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              {discovery?.prompts?.length ?? statusData?.prompts_count ?? "—"} {ui("Reusable Prompts • Protocol")}{" "}
              {discovery?.server_info?.protocol_version || "MCP"}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>{ui("Security & Auth")}</span>
              <ShieldCheck className="w-4 h-4 text-brand-bright" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)]">{ui("Bearer JWT + API Keys")}</p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              {ui("Rate limit:")} {statusData?.rate_limit_per_min ?? "—"}
              {ui("/min • Timeout:")} {statusData?.timeout_seconds ?? "—"}s
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>{ui("Invocation Telemetry")}</span>
              <Activity className="w-4 h-4 text-brand-mint" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)]">
              {statusData?.usage_stats?.total_invocations ?? 0} {ui("Calls")}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              {ui("Success:")} {statusData?.usage_stats?.success_count ?? 0} {ui("• Denied/Errors:")}{" "}
              {statusData?.usage_stats?.error_or_denied_count ?? 0} {ui("• Clients:")}{" "}
              {statusData?.connected_clients?.length ?? 0}
            </p>
          </div>
        </div>

        {/* Interactive MCP Tool Tester */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Discovered Tools Sidebar */}
          <div className="lg:col-span-4 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint flex items-center gap-2">
              <Terminal className="w-4 h-4 text-brand-bright" />
              <span>
                {ui("MCP Tools (")}
                {discovery?.tools?.length || 0})
              </span>
            </h2>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {(discovery?.tools || []).map((tool) => {
                const active = selectedTool === tool.name;
                return (
                  <button
                    key={tool.name}
                    onClick={() => handleSelectTool(tool.name)}
                    className={`w-full text-left p-3 rounded-xl border transition-all ${
                      active
                        ? "bg-brand-emerald/15 border-brand-mint shadow-sm"
                        : "bg-[var(--bg-elevated)] border-[var(--border-color)] hover:border-brand-mint/40"
                    }`}
                  >
                    <div className="font-mono text-xs font-bold text-[var(--text-primary)]">{tool.name}</div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">
                      {tool.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Invocation Panel */}
          <div className="lg:col-span-8 p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)] font-mono">{selectedTool}</h2>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("Dispatches a genuine MCP Streamable HTTP JSON-RPC `tools/call` via `JurisNovaMCPClient`.")}
                </p>
              </div>
              <button
                onClick={handleInvokeTool}
                disabled={invoking}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg text-xs font-extrabold shadow-glow-sm hover:opacity-95 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{invoking ? "Invoking via MCP..." : "Invoke MCP Tool"}</span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                {ui("Structured JSON Arguments")}
              </label>
              <textarea
                rows={5}
                value={toolArgsText}
                onChange={(e) => setToolArgsText(e.target.value)}
                className="w-full p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
              />
            </div>

            {toolOutput && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-brand-mint">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ui("Structured MCP Protocol Response (")}
                    {toolOutput.transport})
                  </span>
                </div>
                <pre className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--text-primary)] overflow-x-auto max-h-80">
                  {JSON.stringify(toolOutput.result, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Resources, Prompts & Scoped API Keys */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-bright" />
              <span>{ui("MCP Resource & Prompt Registry")}</span>
            </h2>
            <div className="space-y-2">
              {(discovery?.resources || []).map((r) => (
                <div
                  key={r.uri}
                  className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]"
                >
                  <div className="font-mono text-xs font-semibold text-brand-bright">{r.uri}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{r.description}</div>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[var(--border-color)]">
              <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase mb-2">
                {ui("Registered Prompts (")}
                {discovery?.prompts?.length || 0})
              </p>
              <div className="flex flex-wrap gap-2">
                {(discovery?.prompts || []).map((p) => (
                  <span
                    key={p.name}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--text-primary)]"
                  >
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-brand-bright" />
              <span>{ui("Scoped External MCP Client API Keys")}</span>
            </h2>
            <form onSubmit={handleCreateKey} className="flex gap-2">
              <input
                type="text"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder={ui("Client label (e.g. Claude Desktop / Regulator Gateway)")}
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-brand-emerald/20 hover:bg-brand-emerald/30 border border-brand-mint/30 text-brand-mint text-xs font-bold"
              >
                {ui("Issue Key")}
              </button>
            </form>
            {createdRawKey && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs space-y-1">
                <div className="font-bold text-emerald-300">{ui("New Scoped MCP Bearer Key (copy now):")}</div>
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-primary)] break-all">
                  <span>{createdRawKey}</span>
                  <button
                    onClick={() => navigator.clipboard?.writeText(createdRawKey)}
                    className="p-1 rounded hover:bg-emerald-500/20"
                    title={ui("Copy API Key")}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {keys.map((k) => (
                <div
                  key={k.id}
                  className="p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{k.name}</div>
                    <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                      {k.key_prefix}... • {(k.scopes || []).join(", ")}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-forest/20 text-brand-mint">
                    {k.is_active ? "Active" : "Revoked"}
                  </span>
                </div>
              ))}
              {keys.length === 0 && (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ui("No scoped MCP API keys issued yet.")}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Invocation Audit History */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint">
            {ui("Recent MCP Audit & Invocation Ledger (")}
            {history.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[10px] uppercase text-[var(--text-secondary)]">
                  <th className="py-2 pr-3">{ui("Operation")}</th>
                  <th className="py-2 pr-3">{ui("Target")}</th>
                  <th className="py-2 pr-3">{ui("Client / Subject")}</th>
                  <th className="py-2 pr-3">{ui("Status")}</th>
                  <th className="py-2 pr-3">{ui("Latency")}</th>
                  <th className="py-2">{ui("Timestamp")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-elevated)]/40">
                    <td className="py-2 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">
                      {item.operation_type}
                    </td>
                    <td className="py-2 pr-3 font-mono font-semibold text-[var(--text-primary)]">
                      {item.target_name}
                    </td>
                    <td className="py-2 pr-3 text-[11px] text-[var(--text-secondary)]">
                      {item.actor_subject || item.client_id}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === "success"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        <InterfaceLabel value={item.status} />
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px]">
                      {item.latency_ms} {ui("ms")}
                    </td>
                    <td className="py-2 text-[11px] text-[var(--text-secondary)]">
                      {item.created_at ? new Date(item.created_at).toLocaleString() : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
