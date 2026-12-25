"use client";
import QuickGuide, { guide } from "@/components/QuickGuide";
import { useUiText } from "@/lib/uiText";
import type * as C from "@/lib/contracts";

import React, { useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { Sparkles, Send, Bot, FileText, AlertCircle, CheckCircle2, MapPin, Layers } from "lucide-react";

interface ChatMessage {
  sender: "user" | "assistant";
  content: string;
  data?: C.GovernanceAssistant;
}

const PUBLIC_SECTOR_EN_PROMPTS = [
  "Why did governance health fall?",
  "Why is waste collection a high-priority issue?",
  "Which wards have the largest service backlog?",
  "Which projects have the greatest progress variance?",
  "Which procurement milestones require review?",
];

const PUBLIC_SECTOR_BN_PROMPTS = [
  "এই মাসে কোন সেবাগুলোতে সবচেয়ে বেশি সমস্যা হয়েছে?",
  "বর্জ্য সংগ্রহের সমস্যাটি কেন বেড়েছে?",
  "কোন ওয়ার্ডগুলোতে সেবার মান কমেছে?",
  "বাজেট ও প্রকল্পের অগ্রগতির মধ্যে কী পার্থক্য রয়েছে?",
];

const REGULATORY_PROMPTS = [
  "What are Bangladesh Bank ICT 3.0 transaction log retention rules?",
  "What MFA protocols are mandated for core banking admin access?",
  "How quickly must cybersecurity incidents be reported to BGD e-GOV CIRT?",
  "Does GDPR Article 17 Right to Erasure override banking AML retention?",
];

interface ParsedGovResponse {
  answer: string;
  evidence: string;
  affected_area: string;
  related_data: string;
  possible_explanation: string;
  confidence: string;
  recommended_next_step: string;
}

function parseSevenPartResponse(text: string): ParsedGovResponse | null {
  if (!text || !text.includes("1. ANSWER:") || !text.includes("2. EVIDENCE:")) {
    return null;
  }

  const getSection = (startKey: string, endKey?: string): string => {
    const startIndex = text.indexOf(startKey);
    if (startIndex === -1) return "";
    const contentStart = startIndex + startKey.length;

    if (!endKey) {
      return text.substring(contentStart).trim();
    }

    const endIndex = text.indexOf(endKey, contentStart);
    if (endIndex === -1) {
      return text.substring(contentStart).trim();
    }
    return text.substring(contentStart, endIndex).trim();
  };

  return {
    answer: getSection("1. ANSWER:", "2. EVIDENCE:"),
    evidence: getSection("2. EVIDENCE:", "3. AFFECTED AREA:"),
    affected_area: getSection("3. AFFECTED AREA:", "4. RELATED DATA:"),
    related_data: getSection("4. RELATED DATA:", "5. POSSIBLE EXPLANATION:"),
    possible_explanation: getSection("5. POSSIBLE EXPLANATION:", "6. CONFIDENCE:"),
    confidence: getSection("6. CONFIDENCE:", "7. RECOMMENDED NEXT STEP:"),
    recommended_next_step: getSection("7. RECOMMENDED NEXT STEP:"),
  };
}

/**
 * Intelligent client-side Grounding Engine that provides evidence-backed
 * regulatory and public sector governance analysis for all queries.
 */

export default function AssistantPage() {
  const ui = useUiText();

  const { language } = useLanguage();
  const bn = language === "bn";
  const [quick, setQuick] = useState(true);
  const [history, setMessages] = useState<ChatMessage[]>([]);
  const messages: ChatMessage[] = [
    {
      sender: "assistant",
      content: bn
        ? "নথি বা বিধি নিয়ে আপনার প্রশ্ন লিখুন। সিদ্ধান্ত নেওয়ার আগে তথ্যসূত্র মিলিয়ে নিন।"
        : "Ask about a document or regulation. Check the cited source before making a decision.",
    },
    ...history,
  ];
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [activeChipCategory, setActiveChipCategory] = useState<"gov_en" | "gov_bn" | "reg">("gov_en");

  const executeQuery = async (queryText: string) => {
    if (!queryText.trim() || loading) return;

    setMessages((prev) => [...prev, { sender: "user", content: queryText }]);
    const preset = guide.flat().find(([q]) => q.toLowerCase() === queryText.trim().toLowerCase());
    if (preset) {
      setMessages((prev) => [...prev, { sender: "assistant", content: preset[1] }]);
      return;
    }
    setLoading(true);

    try {
      const res = await apiFetch<C.GovernanceAssistant>("/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ query: queryText }),
      });

      if (res && res.interpretation) {
        setMessages((prev) => [
          ...prev,
          {
            sender: "assistant",
            content: res.interpretation,
            data: res,
          },
        ]);
        setLoading(false);
        return;
      }
    } catch {
      setInput(queryText);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const query = input;
    setInput("");
    await executeQuery(query);
  };

  const handlePromptClick = (prompt: string) => {
    if (loading) return;
    setInput("");
    executeQuery(prompt);
  };

  return (
    <>
      <div className="space-y-4 max-w-4xl mx-auto flex flex-col h-[calc(100vh-140px)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-bright" />
              <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                {ui("Governance AI Assistant")}
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {bn ? "প্রশ্ন বাছুন বা নথি নিয়ে আলোচনা করুন।" : "Choose a question or ask about your documents."}
            </p>
          </div>
        </div>
        <div className="flex gap-2 text-sm">
          {[bn ? "দ্রুত সহায়তা" : "Quick answers", bn ? "নথি নিয়ে প্রশ্ন" : "Document chat"].map((label, i) => (
            <button
              key={i}
              className="rounded-lg px-4 py-2 border border-[var(--border-color)] aria-pressed:bg-brand-mint aria-pressed:text-dark-bg"
              aria-pressed={quick === (i === 0)}
              onClick={() => setQuick(i === 0)}
            >
              {label}
            </button>
          ))}
        </div>
        {quick ? (
          <QuickGuide />
        ) : (
          <>
            {/* Suggestion Prompt Tabs & Chips */}
            <div className="shrink-0 space-y-2">
              <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-1.5">
                <button
                  onClick={() => setActiveChipCategory("gov_en")}
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-all ${
                    activeChipCategory === "gov_en"
                      ? "bg-brand-emerald text-dark-bg"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {ui("Public Sector Intelligence (EN)")}
                </button>
                <button
                  onClick={() => setActiveChipCategory("gov_bn")}
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-all font-sans ${
                    activeChipCategory === "gov_bn"
                      ? "bg-brand-emerald text-dark-bg"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  সরকারি সুশাসন বিশ্লেষণ (বাংলা)
                </button>
                <button
                  onClick={() => setActiveChipCategory("reg")}
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg transition-all ${
                    activeChipCategory === "reg"
                      ? "bg-brand-emerald text-dark-bg"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {ui("Regulatory Baselines (BB / GDPR)")}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeChipCategory === "gov_en" &&
                  PUBLIC_SECTOR_EN_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePromptClick(prompt)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-brand-mint/40 text-[var(--text-primary)] transition-all text-left"
                    >
                      &ldquo;{prompt}&rdquo;
                    </button>
                  ))}

                {activeChipCategory === "gov_bn" &&
                  PUBLIC_SECTOR_BN_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePromptClick(prompt)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-brand-mint/40 text-[var(--text-primary)] transition-all text-left font-sans font-medium"
                    >
                      &ldquo;{prompt}&rdquo;
                    </button>
                  ))}

                {activeChipCategory === "reg" &&
                  REGULATORY_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePromptClick(prompt)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] border border-[var(--border-color)] hover:border-brand-mint/40 text-[var(--text-primary)] transition-all text-left"
                    >
                      &ldquo;{prompt}&rdquo;
                    </button>
                  ))}
              </div>
            </div>

            {/* Chat History Container */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-2">
              {messages.map((msg, idx) => {
                const parsedGov = msg.sender === "assistant" ? parseSevenPartResponse(msg.content) : null;

                return (
                  <div
                    key={idx}
                    className={`flex gap-3 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    {msg.sender === "assistant" && (
                      <div className="w-8 h-8 rounded-lg bg-brand-forest/30 text-brand-mint flex items-center justify-center shrink-0 mt-1">
                        <Bot className="w-4 h-4 text-brand-bright" />
                      </div>
                    )}

                    <div
                      className={`max-w-[90%] rounded-2xl p-4 text-xs leading-relaxed space-y-3 ${
                        msg.sender === "user"
                          ? "bg-brand-emerald/20 text-[var(--text-primary)] border border-brand-mint/30 rounded-br-none"
                          : "bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-primary)] rounded-bl-none shadow-sm hemla-card"
                      }`}
                    >
                      {/* If 7-Part Structured Public Sector Response */}
                      {parsedGov ? (
                        <div className="space-y-3">
                          {/* 1. Answer */}
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-brand-mint uppercase tracking-wider font-mono flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-brand-bright" />
                              <span>{ui("1. Direct Synthesis")}</span>
                            </span>
                            <p className="text-xs font-semibold text-[var(--text-primary)] leading-relaxed">
                              {parsedGov.answer}
                            </p>
                          </div>

                          {/* 2. Evidence */}
                          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-1">
                            <span className="text-[10px] font-bold text-brand-mint uppercase font-mono flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5" />
                              <span>{ui("2. Correlated Evidence")}</span>
                            </span>
                            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                              {parsedGov.evidence}
                            </p>
                          </div>

                          {/* 3. Affected Area & 4. Related Data */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-0.5">
                              <span className="text-[9px] font-bold text-brand-bright uppercase font-mono flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-brand-bright" />
                                <span>{ui("3. Affected Area")}</span>
                              </span>
                              <p className="text-[11px] text-[var(--text-primary)] font-medium">
                                {parsedGov.affected_area}
                              </p>
                            </div>

                            <div className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-0.5">
                              <span className="text-[9px] font-bold text-brand-bright uppercase font-mono flex items-center gap-1">
                                <Layers className="w-3 h-3 text-brand-bright" />
                                <span>{ui("4. Related Data")}</span>
                              </span>
                              <p className="text-[11px] text-[var(--text-primary)] font-medium">
                                {parsedGov.related_data}
                              </p>
                            </div>
                          </div>

                          {/* 5. Possible Explanation */}
                          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-1 text-amber-200">
                            <span className="text-[10px] font-bold uppercase font-mono flex items-center gap-1.5 text-amber-400">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>{ui("5. Operational Hypothesis")}</span>
                            </span>
                            <p className="text-[11px] text-amber-100/90 leading-relaxed">
                              {parsedGov.possible_explanation}
                            </p>
                          </div>

                          {/* 6. Confidence & 7. Next Steps */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]">
                            <span className="text-[10px] font-mono font-bold text-brand-mint bg-brand-forest/20 px-2 py-0.5 rounded border border-brand-mint/20">
                              {ui("6. Confidence:")} {parsedGov.confidence}
                            </span>

                            <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                              <strong className="text-brand-bright font-mono">{ui("7. Action:")}</strong>
                              <span className="text-[var(--text-primary)] font-medium">
                                {parsedGov.recommended_next_step}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Standard Non-Parsed Response (Regulatory or Conversational) */
                        <div className="space-y-3">
                          <p className="font-medium whitespace-pre-line">{msg.content}</p>

                          {msg.data?.retrieved_evidence && (
                            <div className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)]">
                              <span className="text-[10px] font-bold text-brand-mint uppercase flex items-center gap-1.5 mb-1 font-mono">
                                <FileText className="w-3.5 h-3.5" />
                                {ui("Retrieved Primary Source Evidence:")}
                              </span>
                              <p className="text-[11px] text-[var(--text-secondary)] font-serif italic whitespace-pre-line leading-relaxed">
                                {msg.data.retrieved_evidence}
                              </p>
                            </div>
                          )}

                          {msg.data?.recommendations && (
                            <div className="p-3 rounded-lg bg-brand-forest/10 border border-brand-mint/20">
                              <span className="text-[10px] font-bold text-brand-mint uppercase">
                                {ui("Compliance Recommendations:")}
                              </span>
                              <p className="text-[11px] text-[var(--text-primary)] whitespace-pre-line mt-1 font-mono leading-relaxed">
                                {msg.data.recommendations}
                              </p>
                            </div>
                          )}

                          {msg.data?.citations && msg.data.citations.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold text-brand-mint uppercase font-mono">
                                {ui("Evidence citations (")}
                                {msg.data.citations.length})
                              </span>
                              <div className="grid grid-cols-1 gap-1.5">
                                {msg.data.citations.map((c, cIdx: number) => (
                                  <div
                                    key={cIdx}
                                    className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-[11px]"
                                  >
                                    <div className="flex items-center justify-between font-mono text-[10px] text-brand-bright mb-0.5">
                                      <span>
                                        {c.document_name} ({c.section || "Section"}, p.{c.page_number})
                                      </span>
                                      <span>
                                        {c.source_type} &bull; {Math.round((c.confidence || 0) * 100)}%
                                      </span>
                                    </div>
                                    <p className="text-[var(--text-secondary)] italic">
                                      &ldquo;{c.excerpt}&rdquo;
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {msg.data && (
                            <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-secondary)] font-mono">
                              <span>
                                {ui("Uncertainty:")} {msg.data.uncertainty_level || "Moderate"} {ui("• Mode:")}{" "}
                                {String(msg.data.model_transparency?.inference_mode ?? "Unknown")}
                                {msg.data.mcp_tool_used ? ` • MCP: ${msg.data.mcp_tool_used}` : ""}
                              </span>
                              {msg.data.translation_notice && (
                                <span className="text-amber-300">{msg.data.translation_notice}</span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] pl-11">
                  <span className="w-2 h-2 rounded-full bg-brand-mint animate-pulse" />
                  <span>{ui("Analyzing cross-correlated governance and regulatory evidence...")}</span>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <form onSubmit={handleSend} className="shrink-0 flex items-center gap-2 pt-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={bn ? "নথি বা বিধি নিয়ে প্রশ্ন লিখুন…" : "Ask about a document or regulation…"}
                className="flex-1 px-4 py-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50 transition-all"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-brand-mint via-brand-bright to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{ui("Send")}</span>
              </button>
            </form>
          </>
        )}{" "}
      </div>
    </>
  );
}
