"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CheckCircle2, Plus, ShieldAlert } from "lucide-react";

export default function RemediationManagementPage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [tasks, setTasks] = useState<C.RemediationTask[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>("");
  const [newTaskDesc, setNewTaskDesc] = useState<string>("");
  const [newTaskPriority, setNewTaskPriority] = useState<string>("High");
  const [newTaskAssigned, setNewTaskAssigned] = useState<string>("");
  const [evidenceInput, setEvidenceInput] = useState<{ [id: string]: string }>({});

  const loadTasks = async () => {
    try {
      const data = await apiFetch<C.RemediationTask[]>("/remediation/tasks");
      if (Array.isArray(data)) {
        setTasks(data);
      }
    } catch {
      return;
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask = {
      title: newTaskTitle,
      description: newTaskDesc,
      priority: newTaskPriority,
      assigned_to: newTaskAssigned,
      due_date: "30 Days",
    };

    try {
      await apiFetch<unknown>("/remediation/tasks", {
        method: "POST",
        body: JSON.stringify(newTask),
      });
      loadTasks();

      setShowCreateModal(false);
      setNewTaskTitle("");
      setNewTaskDesc("");
    } catch {
      return;
    }
  };

  const handleApproveAction = async (taskId: string, action: string) => {
    try {
      await apiFetch<unknown>(`/remediation/tasks/${taskId}/approve`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      loadTasks();
    } catch {
      return;
    }
  };

  const handleSubmitEvidence = async (taskId: string) => {
    const evText = evidenceInput[taskId];
    if (!evText || !evText.trim()) {
      alert("Please provide completion evidence notes or URL.");
      return;
    }

    try {
      await apiFetch<unknown>(`/remediation/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "Completed",
          completion_evidence: evText,
        }),
      });
      loadTasks();
    } catch {
      return;
    }
  };

  const filteredTasks = tasks.filter((t) => filter === "ALL" || t.status === filter || t.priority === filter);

  return (
    <>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {bn ? "সংশোধনমূলক কাজ পরিচালনা" : "Corrective actions"}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Workflow: Identified Gap → Proposed Action → Human Review → Approved → Assigned → In Progress → Completed → Verified.",
              )}
            </p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{bn ? "নতুন সংশোধনমূলক কাজ" : "New Remediation Task"}</span>
          </button>
        </div>

        {/* Governance Banner */}
        <div className="p-4 rounded-xl bg-brand-forest/15 border border-brand-mint/20 flex items-center justify-between text-xs text-brand-mint">
          <div className="flex min-w-0 items-center gap-2.5 break-words">
            <ShieldAlert className="w-4 h-4 text-brand-bright" />
            <span>
              {ui(
                "AI Governance Rule Enforced: AI proposes corrective actions; Human Officers must authorize execution.",
              )}
            </span>
          </div>
          <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-brand-forest/30">
            {bn ? "মানব পর্যালোচনা" : "Human review"}
          </span>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["ALL", "Proposed Action", "Approved", "In Progress", "Completed", "Critical"].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                filter === st
                  ? "bg-brand-emerald text-dark-bg font-bold shadow-glow-sm"
                  : "bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:text-[var(--text-primary)]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {/* Task Cards */}
        <div className="space-y-4">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-4 hemla-card"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-color)] pb-3">
                <div>
                  <h3 className="text-xs font-bold text-[var(--text-primary)]">{task.title}</h3>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {ui("Assigned:")} <span className="text-brand-mint font-semibold">{task.assigned_to}</span>{" "}
                    {ui("• Due:")} {task.due_date}
                  </p>
                </div>

                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded font-mono ${
                      task.priority === "Critical"
                        ? "bg-red-500/20 text-red-300 border border-red-500/30"
                        : "bg-brand-forest/20 text-brand-mint border border-brand-mint/20"
                    }`}
                  >
                    <InterfaceLabel value={task.priority} /> {ui("Priority")}
                  </span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-color)] font-mono">
                    {ui("Status:")} <InterfaceLabel value={task.status} />
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-primary)] leading-relaxed bg-[var(--bg-elevated)] p-3 rounded-lg border border-[var(--border-color)]">
                {task.description}
              </p>

              {/* Completion Evidence if present */}
              {task.completion_evidence && (
                <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/20 text-xs">
                  <span className="text-[10px] font-bold text-brand-bright uppercase flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {bn ? "কাজ শেষ করার প্রমাণ" : "Submitted Completion Evidence:"}
                  </span>
                  <p className="text-[var(--text-primary)] mt-1 font-mono text-[11px]">
                    {task.completion_evidence}
                  </p>
                </div>
              )}

              {/* Action Buttons Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-color)] text-xs">
                <span className="text-[var(--text-secondary)]">
                  {ui("Human Approval:")} <span className="font-bold text-brand-mint">{task.approval_status}</span>
                  {task.approved_by && ` (${task.approved_by})`}
                </span>

                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {task.approval_status === "Pending Review" && (
                    <>
                      <button
                        onClick={() => handleApproveAction(task.id, "Approved")}
                        className="px-3 py-1.5 rounded-lg bg-brand-emerald text-dark-bg hover:opacity-90 font-bold text-xs"
                      >
                        {bn ? "অনুমোদন করুন" : "Authorize Action"}
                      </button>
                      <button
                        onClick={() => handleApproveAction(task.id, "Rejected")}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-red-500/20 text-red-400 border border-[var(--border-color)] text-xs font-semibold"
                      >
                        {bn ? "প্রত্যাখ্যান করুন" : "Reject"}
                      </button>
                    </>
                  )}

                  {task.status !== "Completed" && task.approval_status === "Approved" && (
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder={ui("Log completion evidence hash or PR...")}
                        value={evidenceInput[task.id] || ""}
                        onChange={(e) => setEvidenceInput({ ...evidenceInput, [task.id]: e.target.value })}
                        className="min-w-0 w-full sm:w-auto px-2.5 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
                      />
                      <button
                        onClick={() => handleSubmitEvidence(task.id)}
                        className="px-3 py-1 rounded bg-brand-forest/30 hover:bg-brand-forest/50 border border-brand-mint/30 text-brand-mint text-xs font-semibold whitespace-nowrap"
                      >
                        {bn ? "যাচাই করে বন্ধ করুন" : "Verify & Close"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Create Task Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-slide-up">
            <div className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-card-subtle space-y-4">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {bn ? "সংশোধনমূলক কাজের প্রস্তাব করুন" : "Create Proposed Remediation Task"}
              </h2>
              <form onSubmit={handleCreateTask} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {bn ? "কাজের শিরোনাম" : "Task Title"}
                  </label>
                  <input
                    type="text"
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder={ui("e.g. Enforce Hardware MFA on Core Switches")}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {bn ? "বিবরণ ও সংশোধন পরিকল্পনা" : "Description & Remediation Plan"}
                  </label>
                  <textarea
                    rows={3}
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder={ui("Specific technical steps required to close the compliance gap...")}
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      {ui("Priority")}
                    </label>
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none"
                    >
                      <option value="Critical">{ui("Critical")}</option>
                      <option value="High">{ui("High")}</option>
                      <option value="Moderate">{ui("Moderate")}</option>
                      <option value="Low">{ui("Low")}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      {ui("Assignee")}
                    </label>
                    <input
                      type="text"
                      value={newTaskAssigned}
                      onChange={(e) => setNewTaskAssigned(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-color)]">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {bn ? "বাতিল" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg font-bold text-xs"
                  >
                    {bn ? "পর্যালোচনার জন্য জমা দিন" : "Submit for Review"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
