"use client";
import { useUiText } from "@/lib/uiText";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Building2, Users, CheckCircle2, Save, Lock, Scale } from "lucide-react";

export default function SettingsPage() {
  const ui = useUiText();

  const { user, setUser } = useAuth();
  const bn = useLanguage().language === "bn";
  const [org, setOrg] = useState<C.Organization | null>(null);
  const [members, setMembers] = useState<C.Members>([]);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [orgData, memberList] = await Promise.all([
          apiFetch<C.Organization>("/organizations/current"),
          apiFetch<C.Members>("/organizations/members"),
        ]);
        if (orgData && orgData.name) setOrg(orgData);
        if (Array.isArray(memberList)) setMembers(memberList);
      } catch {
        return;
      }
    };
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    setSaveSuccess(false);
    try {
      const saved = await apiFetch<C.Organization>("/organizations/current", {
        method: "PATCH",
        body: JSON.stringify({
          name: org.name,
          jurisdiction: org.jurisdiction,
          industry: org.industry,
        }),
      });
      setOrg(saved);
      if (user && user.organization_id === saved.id) {
        const updated = { ...user, organization_name: saved.name };
        setUser(updated);
        localStorage.setItem("jurisnova_user", JSON.stringify(updated));
      }
    } catch {
      return;
    }
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  if (!org)
    return (
      <>
        <p>Organization unavailable / প্রতিষ্ঠানের তথ্য পাওয়া যায়নি</p>
      </>
    );
  return (
    <>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="border-b border-[var(--border-color)] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {bn ? "প্রতিষ্ঠান ও নিরাপত্তা সেটিংস" : "Organization & Security Settings"}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-forest/20 text-brand-mint border border-brand-mint/20 font-mono">
                {ui("MULTI-TENANT ISOLATED")}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {ui(
                "Multi-Tenant Data Partitioning • Role-Based Access Control (RBAC) • Segregation of Duties (SoD).",
              )}
            </p>
          </div>
        </div>

        {saveSuccess && (
          <div className="p-3.5 rounded-xl bg-brand-forest/30 border border-brand-mint text-brand-mint text-xs font-semibold flex items-center gap-2 animate-fade-slide-up">
            <CheckCircle2 className="w-4 h-4 text-brand-bright" />
            <span>{bn ? "প্রতিষ্ঠানের তথ্য সংরক্ষিত হয়েছে" : "Organization settings saved."}</span>
          </div>
        )}

        {/* What is Organization Settings? - Explanatory Governance Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-2 hemla-card">
            <div className="flex items-center gap-2 text-brand-bright text-xs font-bold uppercase tracking-wider">
              <Building2 className="w-4 h-4 text-brand-mint" />
              <span>{ui("Multi-Tenant Isolation")}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {bn
                ? "এই প্রতিষ্ঠানের সদস্যদের তালিকা নিচে দেখুন।"
                : "Review the current organization and its members below."}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-2 hemla-card">
            <div className="flex items-center gap-2 text-brand-bright text-xs font-bold uppercase tracking-wider">
              <Scale className="w-4 h-4 text-brand-mint" />
              <span>{ui("Segregation of Duties")}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {ui(
                "Mandates separation between administrators who configure systems, compliance officers who sign off on gap findings, risk analysts who score threat vectors, and independent auditors.",
              )}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-2 hemla-card">
            <div className="flex items-center gap-2 text-brand-bright text-xs font-bold uppercase tracking-wider">
              <Lock className="w-4 h-4 text-brand-mint" />
              <span>{ui("Regulatory Boundary")}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {ui(
                "Establishes the organization's legal jurisdiction (e.g. Bangladesh Bank ICT 3.0 vs EU GDPR), dictating active compliance rules, retention thresholds, and penalty schedules.",
              )}
            </p>
          </div>
        </div>

        {/* Organization Details Form */}
        {org && (
          <form
            onSubmit={handleSave}
            className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint flex items-center gap-2">
                <Building2 className="w-4 h-4 text-brand-bright" />
                <span>{ui("Organization Legal Profile")}</span>
              </h2>
              <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                {ui("Tenant ID:")} {org.slug ?? "—"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {bn ? "প্রতিষ্ঠানের নিবন্ধিত নাম" : "Organization Legal Name"}
                </label>
                <input
                  type="text"
                  value={org.name || ""}
                  onChange={(e) => setOrg({ ...org, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {bn ? "প্রধান অধিক্ষেত্র" : "Primary Jurisdiction"}
                </label>
                <input
                  type="text"
                  value={org.jurisdiction || ""}
                  onChange={(e) => setOrg({ ...org, jurisdiction: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {bn ? "শিল্প ও খাত" : "Industry & Sector"}
                </label>
                <input
                  type="text"
                  value={org.industry || ""}
                  onChange={(e) => setOrg({ ...org, industry: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  {ui("Organization Slug (Immutable Identifier)")}
                </label>
                <input
                  type="text"
                  disabled
                  value={org.slug || ""}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-secondary)] opacity-60 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm hover:opacity-95 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{ui("Save Organization Profile")}</span>
              </button>
            </div>
          </form>
        )}

        {/* Team RBAC Members */}
        <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint flex items-center gap-2">
              <Users className="w-4 h-4 text-brand-bright" />
              <span>
                {ui("Role-Based Access Control (RBAC) & Team Roster (")}
                {members.length})
              </span>
            </h2>
            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
              {ui("Enforced by Zero-Trust Middleware")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {members.map((m) => (
              <div
                key={m.id || m.email}
                className="p-4 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-color)] space-y-2 hemla-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-xs text-[var(--text-primary)]">{m.full_name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] font-mono">{m.email}</p>
                  </div>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/30 shrink-0">
                    {m.role}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
