"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import { useState, useEffect } from "react";
import FindingReview from "@/components/FindingReview";
import { apiFetch } from "@/lib/api";
import { SearchCode, Bot, ShieldCheck, CheckCircle2, FileText, UserCheck } from "lucide-react";

export default function ComplianceAnalyzePage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [regulatorySources, setRegulatorySources] = useState<C.RegulatorySource[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>("");
  const [policyScope, setPolicyScope] = useState<string>("Data Retention & Audit Log Archival");
  const [stage, setStage] = useState("");
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  const [result, setResult] = useState<C.ComplianceAssessment | null>(null);
  const [agentTrace, setAgentTrace] = useState<C.AgentMessage[]>([]);
  const [runMetadata, setRunMetadata] = useState<C.RunMetadata | null>(null);

  const [reviewSuccessMsg, setReviewSuccessMsg] = useState<string | null>(null);

  // Load available regulatory standards
  useEffect(() => {
    const loadSources = async () => {
      try {
        const sources = await apiFetch<C.RegulatorySource[]>("/regulatory/sources");
        if (Array.isArray(sources) && sources.length > 0) {
          setRegulatorySources(sources);
          setSelectedSource(sources[0].id);
          return;
        }
      } catch {
        return;
      }
    };
    loadSources();
  }, []);

  const handleRunInvestigation = async (scopeToUse?: string, sourceToUse?: string) => {
    const finalScope = scopeToUse || policyScope;
    const finalSource = sourceToUse || selectedSource;

    setStage("");
    setIsExecuting(true);
    setRunMetadata(null);
    setAgentTrace([]);
    setResult(null);
    setReviewSuccessMsg(null);

    try {
      const res = await apiFetch<C.ComplianceAssessment>(
        "/compliance/investigate",
        {
          method: "POST",
          body: JSON.stringify({
            policy_scope: finalScope,
            regulatory_source_id: finalSource,
          }),
        },
        setStage,
      );
      setResult(res);

      // Fetch the execution trace from agent run
      if (res.agent_execution_id) {
        try {
          const runDetails = await apiFetch<C.AgentRun>(`/agents/runs/${res.agent_execution_id}`);
          setAgentTrace(runDetails.messages || []);
          setRunMetadata(runDetails.output_data || null);
        } catch (e) {
          console.error("Could not fetch trace:", e);
        }
      }
    } catch {
      return;
    } finally {
      setIsExecuting(false);
    }
  };

  const refreshReview = async (saved: C.ComplianceFinding) => {
    setReviewSuccessMsg(bn ? "পর্যালোচনা সংরক্ষিত" : "Saved review");
    try {
      const updated = await apiFetch<C.ComplianceAssessment>("/compliance/assessments/" + saved.assessment_id);
      setResult((previous) => (previous?.id === updated.id ? updated : previous));
    } catch {
      setResult((previous) => (previous?.id === saved.assessment_id ? null : previous));
    }
  };

  return (
    <>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-bright animate-ping" />
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {bn ? "পরিপালন যাচাই" : "Compliance investigation"}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r from-brand-mint to-brand-bright text-dark-bg">
                {ui("SIGNATURE ENGINE")}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Evidence-First Multi-Agent LangGraph Workflow: Policy Extraction → Mandate Mapping → Gap Detection → Risk Matrix → Citation Verification → Human Review.",
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-brand-mint" />
            <span>{bn ? "প্রমাণ যাচাই" : "Evidence verification"}</span>
          </div>
        </div>

        {/* 1. Investigation Configuration Card */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel">
          <h2 className="text-sm font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
            <SearchCode className="w-4 h-4 text-brand-mint" />
            <span>{ui("Launch Evidence Investigation")}</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {/* Input 1: Policy Scope */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {bn ? "নীতিমালা বা নিয়ন্ত্রণের পরিধি" : "Target Policy or Control Scope"}
              </label>
              <input
                type="text"
                value={policyScope}
                onChange={(e) => setPolicyScope(e.target.value)}
                placeholder={ui("e.g. Data Retention, Cloud Access, Incident Response...")}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
              />
            </div>

            {/* Input 2: Regulatory Source */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                {bn ? "প্রযোজ্য বিধিমালা" : "Benchmark Regulatory Source"}
              </label>
              <select
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
              >
                {regulatorySources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.jurisdiction})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="mb-5">
            <span className="text-[11px] font-semibold text-[var(--text-secondary)] mr-2">
              {bn ? "দ্রুত নির্বাচন" : "Quick Presets:"}
            </span>
            <div className="inline-flex flex-wrap gap-2 mt-1">
              {[
                "Data Retention & Audit Log Archival",
                "Administrative Multi-Factor Access",
                "Cyber Incident Notification Timeline",
                "Customer Data Erasure & Privacy Rights",
              ].map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => setPolicyScope(preset)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-brand-mint/10 border border-[var(--border-color)] text-[11px] text-[var(--text-primary)] transition-all"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Launch Button */}
          <button
            onClick={() => handleRunInvestigation()}
            disabled={isExecuting || !selectedSource || !policyScope.trim()}
            className={`w-full py-3 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-extrabold text-xs shadow-glow-sm flex items-center justify-center gap-2 hover:opacity-95 transition-all ${
              isExecuting ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            {isExecuting ? (
              <>
                <Bot className="w-4 h-4 animate-spin text-dark-bg" />
                <span>{bn ? "তদন্ত চলছে…" : "Executing LangGraph Multi-Agent Workflow..."}</span>
              </>
            ) : (
              <>
                <SearchCode className="w-4 h-4" />
                <span>{bn ? "তদন্ত শুরু করুন" : "Execute Multi-Agent Investigation"}</span>
              </>
            )}
          </button>
        </div>

        {isExecuting && <p role="status">{stage || "Waiting for investigation results… / তদন্ত চলছে…"}</p>}
        {!selectedSource && <p role="status">No regulatory source available / কোনো বিধিমালা পাওয়া যায়নি</p>}
        {/* 3. Investigation Results View */}
        {result && (
          <div className="space-y-6">
            {/* Success Toast */}
            {reviewSuccessMsg && (
              <div className="p-3.5 rounded-xl bg-brand-forest/30 border border-brand-mint text-brand-mint text-xs font-semibold flex items-center gap-2 shadow-glow-sm">
                <CheckCircle2 className="w-4 h-4 text-brand-bright" />
                <span>{reviewSuccessMsg}</span>
              </div>
            )}

            {/* Assessment Summary Header */}
            <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4 mb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-mint">
                    {ui("Assessment ID:")} {result.id}
                  </span>
                  <h3 className="text-lg font-bold text-[var(--text-primary)] mt-0.5">{result.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ui("Audit Scope:")} {result.scope_jurisdiction}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs text-[var(--text-secondary)]">{ui("Compliance Score")}</span>
                    <div className="text-2xl font-black text-brand-bright">{result.overall_score}%</div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-brand-forest/20 text-brand-mint border border-brand-mint/30">
                    <InterfaceLabel value={result.status} />
                  </span>
                </div>
              </div>

              {/* Summary Statement */}
              <p className="text-xs text-[var(--text-primary)] leading-relaxed bg-[var(--bg-elevated)] p-4 rounded-xl border border-[var(--border-color)]">
                {result.assessment_summary}
              </p>

              {/* Model Transparency & Legal Disclaimer */}
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-[11px] space-y-1">
                  <div className="font-bold text-brand-mint uppercase font-mono">
                    {ui("Model & MCP Transparency")}
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {ui("Provider:")}{" "}
                    <span className="text-[var(--text-primary)] font-mono">
                      {runMetadata?.model_transparency?.provider ?? "Unknown"}
                    </span>{" "}
                    {ui("• Mode:")}{" "}
                    <span className="text-[var(--text-primary)] font-mono">
                      {runMetadata?.model_transparency?.inference_mode ?? "Unknown"}
                    </span>{" "}
                    {ui("• MCP Calls:")}{" "}
                    <span className="text-[var(--text-primary)] font-mono">
                      {runMetadata?.mcp_invocations?.length ?? 0}
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
                  <span className="font-bold">{ui("Legal Decision-Support Notice:")} </span>
                  {ui(
                    "Outputs provide evidence-grounded regulatory intelligence and do not constitute formal legal advice or autonomous compliance certification.",
                  )}
                </div>
              </div>
            </div>

            {/* Findings & Evidence Grid */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-brand-bright" />
                <span>
                  {ui("Evidentiary Gap Findings (")}
                  {result.findings?.length || 0})
                </span>
              </h3>

              {(result.findings || []).map((finding) => {
                const isImplemented = finding.status === "Implemented";
                const isPartial = finding.status === "Partially Implemented";

                return (
                  <div
                    key={finding.id}
                    className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-brand-mint border border-brand-mint/20">
                          {finding.requirement?.req_code || "MANDATE"}
                        </span>
                        <h4 className="text-xs font-bold text-[var(--text-primary)]">
                          {finding.requirement?.title || "Regulatory Obligation"}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            isImplemented
                              ? "bg-brand-forest/30 text-brand-mint border border-brand-mint/30"
                              : isPartial
                                ? "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30"
                                : "bg-red-500/20 text-red-300 border border-red-500/30"
                          }`}
                        >
                          <InterfaceLabel value={finding.status} />
                        </span>

                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                          {ui("Impact:")} {finding.impact}
                        </span>
                      </div>
                    </div>

                    {/* AI Explanation */}
                    <div>
                      <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">
                        {ui("AI Gap Explanation:")}
                      </span>
                      <p className="text-xs text-[var(--text-primary)] mt-1 leading-relaxed">
                        {finding.explanation}
                      </p>
                    </div>

                    {/* Primary Evidence Box */}
                    {finding.evidence_items && finding.evidence_items.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-brand-mint font-mono flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            {finding.evidence_items[0].document_name || "Primary Policy Source"} &bull;{" "}
                            {finding.evidence_items[0].section_title || "Section"} {ui("(Page")}{" "}
                            {finding.evidence_items[0].page_number})
                          </span>
                          <span className="text-[10px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/20">
                            {finding.verification_status}: {Math.round(finding.confidence * 100)}
                            {ui("% Confidence")}
                          </span>
                        </div>
                        <p className="text-xs italic font-serif text-[var(--text-secondary)] border-l-2 border-brand-bright pl-2.5">
                          &quot;{finding.evidence_items[0].excerpt}&quot;
                        </p>
                        {finding.verification_notes && (
                          <p className="text-[10px] font-mono text-[var(--text-secondary)]">
                            {ui("Verifier Note:")} {finding.verification_notes}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Recommended Remediation Action */}
                    <div className="p-3 rounded-xl bg-brand-forest/10 border border-brand-mint/20">
                      <span className="text-[10px] font-bold text-brand-mint uppercase">
                        {ui("Recommended Corrective Action:")}
                      </span>
                      <p className="text-xs text-[var(--text-primary)] mt-0.5">{finding.recommended_action}</p>
                    </div>

                    {/* Human Review Authorization Actions */}
                    <div className="pt-3 border-t border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-brand-mint" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          {ui("Human Review Status:")}{" "}
                          <span className="text-[var(--text-primary)] font-bold">
                            {finding.human_review_status}
                          </span>
                          {finding.human_reviewer && ` (${finding.human_reviewer})`}
                        </span>
                      </div>

                      <FindingReview finding={finding} allowOverride onSaved={refreshReview} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Step-by-Step Agent Execution Inspector */}
            {agentTrace.length > 0 && (
              <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Bot className="w-4 h-4 text-brand-mint" />
                  <span>{bn ? "এজেন্টের কার্যক্রম" : "Agent Execution Trace (LangGraph Observability)"}</span>
                </h3>
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-2 font-mono text-xs">
                  {agentTrace.map((msg) => (
                    <div
                      key={msg.id}
                      className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)]"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-brand-bright font-bold text-[11px]">[{msg.agent_name}]</span>
                        <span className="text-[10px] text-[var(--text-secondary)] uppercase">
                          {msg.message_type}
                        </span>
                      </div>
                      <p className="text-[var(--text-primary)] text-xs leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
