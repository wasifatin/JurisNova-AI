"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import React, { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { FileText, Upload, Search, Trash2, Layers } from "lucide-react";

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
    const inProgress = documents.some((d) => ["queued", "extracting", "chunking", "embedding"].includes(d.status));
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
            <span>{bn ? "নীতিমালা, মানদণ্ড বা পদ্ধতি আপলোড করুন" : "Ingest Policy, Standard, or Procedure"}</span>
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
            <div
              key={doc.id}
              className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-brand-mint/30 transition-all hemla-card"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-brand-forest/20 text-brand-mint flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5 text-brand-bright" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">{doc.title}</h3>
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      {doc.file_type}
                    </span>
                    <span className="text-[10px] px-2 py-0.2 rounded-full bg-brand-forest/20 text-brand-mint border border-brand-mint/20 font-mono">
                      <InterfaceLabel value={doc.status ?? "Unknown"} />
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {ui("Category:")}{" "}
                    <span className="text-brand-mint font-semibold">
                      <InterfaceLabel value={doc.category} />
                    </span>{" "}
                    &bull; {doc.page_count} {ui("Pages •")} {doc.chunk_count} {ui("Semantic Chunks")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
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
                  disabled={["queued", "extracting", "chunking", "embedding"].includes(doc.status)}
                  onClick={() => handleDelete(doc.id, doc.title)}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all"
                  title={ui("Delete Document")}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
