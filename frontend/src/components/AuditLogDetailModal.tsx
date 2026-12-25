"use client";

import { useUiText } from "@/lib/uiText";
import { ShieldCheck, X } from "lucide-react";

interface AuditLogDetailModalProps {
  log: import("@/lib/contracts").AuditLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function AuditLogDetailModal({ log, isOpen, onClose }: AuditLogDetailModalProps) {
  const ui = useUiText();

  if (!isOpen || !log) return null;

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-slide-up">
      <div className="w-full max-w-lg p-6 rounded-2xl bg-[var(--bg-card)] border border-brand-mint/40 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center border border-brand-mint/30">
              <ShieldCheck className="w-4 h-4 text-brand-bright" />
            </div>
            <div>
              <span className="text-xs font-mono font-bold text-brand-bright">{log.action}</span>
              <p className="text-[10px] text-[var(--text-secondary)] font-mono">
                {ui("Log ID:")} {log.id}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
            <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
              {ui("Actor Email")}
            </span>
            <p className="font-bold text-[var(--text-primary)] mt-0.5">{log.user_email || "Unrecorded"}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
            <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">{ui("Origin IP")}</span>
            <p className="font-mono text-brand-mint font-bold mt-0.5">{log.ip_address || "Unrecorded"}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
            <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">
              {ui("Target Resource")}
            </span>
            <p className="font-bold text-[var(--text-primary)] mt-0.5">{log.resource_type}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)]">
            <span className="text-[10px] text-[var(--text-secondary)] uppercase font-mono">{ui("Timestamp")}</span>
            <p className="font-mono text-[var(--text-secondary)] text-[11px] mt-0.5">
              {new Date(log.created_at).toLocaleString()}
            </p>
          </div>
        </div>

        {log.details && (
          <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2">
            <span className="text-[10px] font-bold text-brand-mint uppercase font-mono">
              {ui("Audit Event Description & Payload:")}
            </span>
            {typeof log.details === "object" ? (
              <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] font-mono text-[11px] space-y-1.5">
                {Object.entries(log.details).map(([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 border-b border-[var(--border-color)]/40 pb-1 last:border-0 last:pb-0"
                  >
                    <span className="text-[var(--text-secondary)]">{key}:</span>
                    <span className="text-brand-bright font-bold truncate">
                      {typeof val === "object" ? JSON.stringify(val) : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">{String(log.details)}</p>
            )}
          </div>
        )}

        <p className="text-xs">
          {ui("Resource ID ·")} {log.resource_id ?? "Unrecorded"}
        </p>
      </div>
    </div>
  );
}
