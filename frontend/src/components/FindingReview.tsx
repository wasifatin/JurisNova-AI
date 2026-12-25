"use client";
import { useUiText } from "@/lib/uiText";
import { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import type { ComplianceFinding } from "@/lib/contracts";

interface Props {
  finding: ComplianceFinding;
  allowOverride?: boolean;
  onSaved: (saved: ComplianceFinding) => void;
}
export default function FindingReview({ finding, allowOverride = false, onSaved }: Props) {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [decision, setDecision] = useState<"Approved" | "Overridden" | null>(null);
  const [notes, setNotes] = useState("");
  const [override, setOverride] = useState("");
  const [saving, setSaving] = useState(false);
  const statuses = [
    ["Implemented", "কার্যকর"],
    ["Partially Implemented", "আংশিক কার্যকর"],
    ["Missing", "অনুপস্থিত"],
    ["Not Verifiable", "যাচাই করা যায়নি"],
  ];
  if (!decision)
    return (
      <div className="flex flex-wrap gap-2 text-xs">
        {finding.human_review_status !== "Approved" && (
          <button
            className="px-3 py-2 rounded-lg bg-brand-emerald/20 border border-brand-mint/30 text-brand-mint font-semibold"
            onClick={() => setDecision("Approved")}
          >
            {bn ? "অনুমোদন করুন" : allowOverride ? "Approve Finding" : "Sign Off"}
          </button>
        )}
        {allowOverride && (
          <button
            className="rounded-lg px-3 py-2 border border-[var(--border-color)]"
            onClick={() => setDecision("Overridden")}
          >
            {bn ? "অবস্থা পরিবর্তন করুন" : "Override Posture"}
          </button>
        )}
      </div>
    );
  return (
    <form
      className="w-full max-w-md grid gap-2 text-xs"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!notes.trim() || saving) return;
        setSaving(true);
        try {
          const saved = await apiFetch<ComplianceFinding>("/compliance/findings/" + finding.id + "/review", {
            method: "PATCH",
            body: JSON.stringify({
              human_review_status: decision,
              human_review_notes: notes.trim(),
              override_status: decision === "Overridden" ? override : undefined,
            }),
          });
          setNotes("");
          setOverride("");
          setDecision(null);
          onSaved(saved);
        } catch {
          return;
        } finally {
          setSaving(false);
        }
      }}
    >
      {decision === "Overridden" && (
        <select
          className="p-2 bg-[var(--bg-elevated)]"
          aria-label={ui("Replacement status")}
          required
          value={override}
          onChange={(e) => setOverride(e.target.value)}
        >
          <option value="">{bn ? "নতুন অবস্থা নির্বাচন করুন" : "Select replacement status"}</option>
          {statuses
            .filter(([status]) => status !== finding.status)
            .map(([status, label]) => (
              <option value={status} key={status}>
                {bn ? label : status}
              </option>
            ))}
        </select>
      )}
      <label>
        {bn ? "পর্যালোচনার মন্তব্য" : "Review notes"}
        <textarea
          required
          autoFocus
          className="mt-1 block w-full border border-[var(--border-color)] rounded-lg p-2 bg-[var(--bg-elevated)]"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <div className="flex justify-end gap-4">
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setDecision(null);
            setNotes("");
            setOverride("");
          }}
        >
          {bn ? "বাতিল" : "Cancel"}
        </button>
        <button
          disabled={saving || !notes.trim() || (decision === "Overridden" && !override)}
          className="bg-brand-mint text-dark-bg rounded-lg px-3 py-2 disabled:opacity-50"
        >
          {bn ? "সংরক্ষণ করুন" : "Save review"}
        </button>
      </div>
    </form>
  );
}
