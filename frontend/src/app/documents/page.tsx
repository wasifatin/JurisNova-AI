"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import {
  FileText,
  Upload,
  Search,
  Trash2,
  Layers,
  ShieldCheck,
  Fingerprint,
  ShieldAlert,
} from "lucide-react";

export default function DocumentsPage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const [documents, setDocuments] = useState<C.Document[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [docCategory, setDocCategory] = useState<string>("Internal Policy");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const fileInput = React.useRef<HTMLInputElement>(null);
  const [indexError, setIndexError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const loadDocuments = async () => {
    try {
      const data = await apiFetch<C.Document[]>("/documents");
      if (Array.isArray(data)) {
        setDocuments(data);
      }
    } catch {
      return;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    const inProgress = documents.some((d) =>
      ["queued", "extracting", "chunking", "embedding"].includes(d.status),
    );
    if (!inProgress) return;
    const timer = setInterval(loadDocuments, 2500);
    return () => clearInterval(timer);
  }, [documents]);

  useEffect(() => {
    const current = documents.find((d) => d.id === pending);
    if (!current) return;
    if (current.status === "indexed") {
      if (fileInput.current) fileInput.current.value = "";
      setFileToUpload(null);
      setPending(null);
    } else if (["OCR_REQUIRED", "FAILED"].includes(current.status)) {
      setIndexError(
        current.status === "OCR_REQUIRED"
          ? "No readable text. Run OCR and upload the searchable PDF."
          : "Indexing failed. Check the file and try again.",
      );
      setPending(null);
    }
  }, [documents, pending]);

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!fileToUpload) {
      alert("Please select a file to upload (PDF, DOCX, TXT).");
      return;
    }
    setIndexError("");
    setUploading(true);
    const formData = new FormData();
    formData.append("file", fileToUpload);
    formData.append("defer_indexing", "true");
    formData.append("category", docCategory);

    try {
      const saved = await apiFetch<C.Document>("/documents/upload", {
        method: "POST",
        body: formData,
      });
      setPending(saved.id);
      setDocuments((prev) => [saved, ...prev.filter((d) => d.id !== saved.id)]);
      await loadDocuments();
    } catch {
      await loadDocuments();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;
    try {
      await apiFetch<unknown>(`/documents/${docId}`, { method: "DELETE" });
    } catch {
      return;
    }
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const filteredDocs = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.file_name && d.file_name.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <>
      {loading && <p role="status">Loading… / লোড হচ্ছে…</p>}
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {bn ? "নথির সংগ্রহশালা" : "Document library"}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-forest/20 text-brand-mint border border-brand-mint/20">
                {documents.length} {ui("files")}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {bn
                ? "PDF, DOCX, TXT, MD · শুধু সূচিভুক্ত নথিতে অনুসন্ধান করা যাবে।"
                : "PDF, DOCX, TXT, MD · Only indexed files are searchable."}
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/20 self-start sm:self-auto">
            {documents.filter((d) => d.status.toLowerCase() === "indexed").length} {ui("indexed")}
          </span>
        </div>

        {/* Upload Form Card */}
        <div className="p-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel">
          <h2 className="text-xs font-bold uppercase tracking-wider text-brand-mint mb-3 flex items-center gap-2">
            <Upload className="w-4 h-4 text-brand-bright" />
            <span>
              {bn ? "নীতিমালা, মানদণ্ড বা পদ্ধতি আপলোড করুন" : "Ingest Policy, Standard, or Procedure"}
            </span>
          </h2>

          <form onSubmit={handleUpload} className="flex flex-col sm:flex-row items-center gap-3">
            <label className="file-choice">
              <input
                type="file"
                ref={fileInput}
                disabled={uploading || !!pending}
                accept=".pdf,.docx,.txt,.md"
                onChange={(e) => setFileToUpload(e.target.files ? e.target.files[0] : null)}
                className="sr-only"
                aria-label={bn ? "ফাইল বাছুন" : "Choose file"}
              />
              <strong>{bn ? "ফাইল বাছুন" : "Choose file"}</strong>
              <span>{fileToUpload?.name ?? (bn ? "কোনো ফাইল বাছা হয়নি" : "No file selected")}</span>
            </label>

            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value)}
              className="w-full sm:w-48 px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none"
            >
              <option value="Internal Policy">{ui("Internal Policy")}</option>
              <option value="Regulatory Baseline">{ui("Regulatory Baseline")}</option>
              <option value="Procedure">{ui("Procedure")}</option>
              <option value="Audit Evidence">{ui("Audit Evidence")}</option>
              <option value="Security Architecture">{ui("Security Architecture")}</option>
            </select>

            <button
              type="submit"
              disabled={uploading || !!pending || !fileToUpload}
              className={`w-full sm:w-auto px-5 py-2 rounded-lg bg-gradient-to-r from-brand-mint to-brand-emerald text-dark-bg font-bold text-xs shadow-glow-sm transition-all ${
                uploading || !!pending || !fileToUpload ? "opacity-50 cursor-not-allowed" : "hover:opacity-90"
              }`}
            >
              {uploading || pending
                ? bn
                  ? "প্রক্রিয়া চলছে…"
                  : "Processing…"
                : bn
                  ? "নথি আপলোড করুন"
                  : "Ingest Document"}
            </button>
          </form>
          {indexError && (
            <p className="mt-3 text-red-400" role="alert">
              {indexError}
            </p>
          )}
        </div>

        {/* Filter & Search Bar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ui("Filter policies and standards by title, file name, or category...")}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-mint/50"
            />
          </div>
        </div>

        {/* Document Cards List */}
        <div className="space-y-3">
          {filteredDocs.map((doc) => (
            <DocumentCard
              key={doc.id}
              doc={doc}
              handleDelete={handleDelete}
              onChecked={(result) =>
                setDocuments((current) =>
                  current.map((item) =>
                    item.id === result.document_id
                      ? {
                          ...item,
                          sha256_hash: result.sha256_hash,
                          integrity_status: result.status,
                          last_verified_at: result.verified_at,
                        }
                      : item,
                  ),
                )
              }
            />
          ))}
        </div>
      </div>
    </>
  );
}

function DocumentCard({
  doc,
  handleDelete,
  onChecked,
}: {
  onChecked: (result: C.Integrity) => void;
  doc: C.Document;
  handleDelete: (id: string, title: string) => Promise<void>;
}) {
  const ui = useUiText();
  const bn = useLanguage().language === "bn";
  const [result, setResult] = useState<C.Integrity | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const hash = doc.sha256_hash;
  const demoReference = doc.doc_metadata?.integrity_reference === "demo_original";
  const processing = ["queued", "extracting", "chunking", "embedding"].includes(doc.status);
  const verified = result ? result.verified : doc.integrity_status === "INTEGRITY VERIFIED";
  const status =
    !hash || failed || busy
      ? null
      : verified
        ? bn
          ? "অখণ্ডতা যাচাই হয়েছে"
          : "INTEGRITY VERIFIED"
        : result || doc.integrity_status === "INTEGRITY CHECK FAILED"
          ? bn
            ? "যাচাই ব্যর্থ"
            : "INTEGRITY CHECK FAILED"
          : null;
  const Icon = verified ? ShieldCheck : ShieldAlert;
  const tone = verified ? "bg-brand-forest/10 text-brand-mint" : "bg-red-500/10 text-red-400";
  async function verify() {
    setMissing(false);
    setBusy(true);
    setFailed(false);
    setResult(null);
    try {
      const data = await apiFetch<C.Integrity>("/documents/" + doc.id + "/verify", { method: "POST" });
      if (data.document_id !== doc.id) throw new Error("Unexpected document");
      if (!data.sha256_hash) {
        setMissing(true);
        return;
      }
      onChecked(data);
      setResult(data);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] hemla-card">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-brand-bright" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-bold text-[var(--text-primary)]">{doc.title}</h3>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                {doc.file_type}
              </span>
              <span className="text-[10px] px-2 py-0.2 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/20 font-mono">
                <InterfaceLabel value={doc.status ?? "Unknown"} />
              </span>
              {status && (
                <span
                  className={
                    "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold " + tone
                  }
                >
                  <Icon size={14} />
                  {status}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              {ui("Category:")}{" "}
              <span className="text-brand-mint font-semibold">
                <InterfaceLabel value={doc.category} />
              </span>{" "}
              &bull; {doc.page_count} {!bn && doc.page_count === 1 ? "Page •" : ui("Pages •")}{" "}
              {doc.chunk_count} {!bn && doc.chunk_count === 1 ? "Semantic Chunk" : ui("Semantic Chunks")}
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs font-mono text-[var(--text-secondary)]">
              {demoReference && (bn ? "ডেমো মূল কপি · " : "Demo original · ")}
              <Fingerprint size={15} /> SHA-256 ·{" "}
              <span title={hash || undefined}>
                {hash ? hash.slice(0, 16) + "…" + hash.slice(-12) : bn ? "যাচাই করুন" : "Check fingerprint"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={verify}
            disabled={busy || processing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[11px] font-semibold text-brand-mint hover:border-brand-mint disabled:opacity-50"
          >
            <ShieldCheck size={15} />
            {busy ? (bn ? "যাচাই চলছে…" : "Checking…") : bn ? "অখণ্ডতা যাচাই" : "Verify Integrity"}
          </button>
          {doc.status.toLowerCase() === "indexed" && (
            <Link
              href={`/documents/${doc.id}`}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-elevated)]/80 border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-primary)] transition-all flex items-center gap-1.5 hover:border-brand-mint/30"
            >
              <Layers className="w-3.5 h-3.5 text-brand-mint" />
              <span>{bn ? "নথির অংশ দেখুন" : "Inspect Chunks"}</span>
            </Link>
          )}

          <button
            disabled={busy || processing}
            onClick={() => handleDelete(doc.id, doc.title)}
            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all"
            title={ui("Delete Document")}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {missing && (
          <p className="mt-3 text-sm">
            {bn
              ? "এই কপির ফিঙ্গারপ্রিন্ট নেই। মূল ফাইলটি আবার আপলোড করুন।"
              : "The server has no fingerprint for this copy. Upload the original file again to start tracking it."}
          </p>
        )}
        {failed && (
          <p className="mt-3 text-sm text-red-400">
            {bn ? "যাচাই করা যায়নি। আবার চেষ্টা করুন।" : "Verification unavailable. Please retry."}
          </p>
        )}
        {result && (
          <div className={"mt-4 rounded-xl border border-current p-4 text-xs space-y-2 " + tone}>
            <div className="flex flex-wrap justify-between gap-2 font-bold">
              <strong>{status}</strong>
              <span>
                {bn ? "যাচাইয়ের সময়" : "Checked"} ·{" "}
                {new Date(result.verified_at).toLocaleString(bn ? "bn-BD" : "en-GB")}
              </span>
            </div>
            <p>
              {!verified && result.expected_demo_edit
                ? bn
                  ? "ডেমোর জন্য সংরক্ষিত কপিতে একটি লাইন যোগ করা হয়েছে। সফল যাচাই দেখতে মূল Access-Log.txt আপলোড করুন।"
                  : "Expected demo mismatch. A line was added to the stored copy. Upload the original Access-Log.txt to see a passing check."
                : bn
                  ? verified
                    ? "ফাইলের SHA-256 মূল ফিঙ্গারপ্রিন্টের সঙ্গে মিলেছে।"
                    : result.recalculated_hash
                      ? "ফাইলের SHA-256 মূল ফিঙ্গারপ্রিন্টের সঙ্গে মেলেনি।"
                      : "সংরক্ষিত ফাইল পড়া যায়নি।"
                  : result.reason}
            </p>
            <div className="space-y-1 font-mono text-[var(--text-primary)] break-all">
              <p>
                {bn ? "সংরক্ষিত" : "Stored"} · {result.sha256_hash ?? "—"}
              </p>
              <p>
                {bn ? "পুনর্গণিত" : "Recalculated"} · {result.recalculated_hash ?? "—"}
              </p>
            </div>
            <p className="italic text-[var(--text-secondary)]">
              {bn
                ? demoReference
                  ? "ডেমোর মূল কপির সঙ্গে তুলনা করা হয়েছে।"
                  : "এই পরীক্ষা আপলোডের পর ফাইল বদলেছে কি না জানায়। এটি নথির আইনি সত্যতা বা লেখকের পরিচয় প্রমাণ করে না।"
                : result.scope_notice}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
