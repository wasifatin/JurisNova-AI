"use client";
import { InterfaceLabel } from "@/lib/uiText";
import { useUiText } from "@/lib/uiText";
import { useLanguage } from "@/context/LanguageContext";
import type * as C from "@/lib/contracts";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Layers, Bookmark, Sparkles } from "lucide-react";

export default function DocumentDetailsPage() {
  const ui = useUiText();

  const bn = useLanguage().language === "bn";
  const params = useParams();
  const docId = params.id as string;
  const [doc, setDoc] = useState<C.Document | null>(null);
  const demoReference = doc?.doc_metadata?.integrity_reference === "demo_original";
  const [chunks, setChunks] = useState<C.DocumentChunk[]>([]);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(false);

  async function verify() {
    if (!doc || checking) return;
    setChecking(true);
    setError(false);
    try {
      const result = await apiFetch<C.Integrity>("/documents/" + doc.id + "/verify", { method: "POST" });
      setDoc((current) =>
        current?.id === result.document_id
          ? {
              ...current,
              sha256_hash: result.sha256_hash,
              integrity_status: result.status,
              last_verified_at: result.verified_at,
              doc_metadata: { ...current.doc_metadata, expected_demo_edit: result.expected_demo_edit },
            }
          : current,
      );
    } catch {
      setError(true);
    } finally {
      setChecking(false);
    }
  }
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadDetails = async () => {
      try {
        const [docData, chunkData] = await Promise.all([
          apiFetch<C.Document>(`/documents/${docId}`),
          apiFetch<C.DocumentChunk[]>(`/documents/${docId}/chunks`),
        ]);
        if (docData && docData.id) {
          setDoc(docData);
          setChunks(chunkData);
          return;
        }
      } catch {
        setDoc(null);
      } finally {
        setLoading(false);
      }
    };

    if (docId) loadDetails();
  }, [docId]);

  return (
    <>
      {loading && <p role="status">Loading… / লোড হচ্ছে…</p>}
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Back Link */}
        <Link
          href="/documents"
          className="inline-flex items-center gap-2 text-xs text-brand-mint hover:underline font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{bn ? "নথির সংগ্রহশালায় ফিরুন" : "Back to Document Library"}</span>
        </Link>

        {doc && (
          <div className="p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] glass-panel space-y-4 hemla-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-mint font-mono">
                  {ui("Document ID:")} {doc.id}
                </span>
                <h1 className="text-xl font-bold text-[var(--text-primary)] mt-0.5">{doc.title}</h1>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {ui("File:")} {doc.file_name} &bull; {Math.round((doc.file_size ?? 0) / 1024)}{" "}
                  {ui("KB • Status:")}{" "}
                  <span className="text-brand-bright font-bold uppercase">{doc.status ?? "Unknown"}</span>
                </p>
              </div>

              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-forest/30 text-brand-mint border border-brand-mint/30 self-start sm:self-auto">
                <InterfaceLabel value={doc.category} />
              </span>
            </div>
          </div>
        )}

        {doc && (
          <section className="hemla-card p-5 space-y-3 border bg-[var(--bg-card)]">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <h2 className="font-bold">{bn ? "মূল ফাইল যাচাই" : "File integrity"}</h2>
              <button
                className="rounded-lg px-4 py-2 bg-brand-mint text-dark-bg text-sm font-bold"
                disabled={checking}
                onClick={verify}
              >
                {checking ? (bn ? "যাচাই চলছে…" : "Checking…") : bn ? "ফাইল যাচাই করুন" : "Verify file"}
              </button>
            </div>
            {demoReference && <p>{bn ? "ডেমোর মূল কপি" : "Reference: bundled demo original"}</p>}
            {doc.sha256_hash && <p className="font-mono text-xs break-all">SHA-256 · {doc.sha256_hash}</p>}
            <p
              role="status"
              className={doc.integrity_status === "INTEGRITY CHECK FAILED" ? "text-red-400" : "text-sm"}
            >
              {!doc.sha256_hash && !error
                ? bn
                  ? "আপলোডের সময় ফিঙ্গারপ্রিন্ট সংরক্ষিত হয়নি।"
                  : "No fingerprint was recorded at upload."
                : error
                  ? bn
                    ? "যাচাই করা যায়নি। আবার চেষ্টা করুন।"
                    : "Check unavailable. Please retry."
                  : doc.integrity_status === "INTEGRITY VERIFIED"
                    ? bn
                      ? "ফাইলটি মূল কপির সঙ্গে মিলেছে"
                      : demoReference
                        ? "File matches the demo original"
                        : "File matches the upload"
                    : doc.integrity_status === "INTEGRITY CHECK FAILED"
                      ? bn
                        ? "ফাইলটি মেলেনি বা পড়া যায়নি।"
                        : "File differs from the reference or could not be read."
                      : bn
                        ? "যাচাই হয়নি"
                        : "Not verified"}
              {!error &&
                doc.last_verified_at &&
                " · " + new Date(doc.last_verified_at).toLocaleString(bn ? "bn-BD" : "en-GB")}
            </p>
            {!error && doc.doc_metadata?.expected_demo_edit === true && (
              <p className="text-xs">
                {bn
                  ? "ডেমোর জন্য সংরক্ষিত কপিতে একটি লাইন যোগ করা হয়েছে।"
                  : "Expected demo mismatch. A line was added to the stored copy."}
              </p>
            )}
            <p className="text-xs text-[var(--text-secondary)]">
              {bn
                ? "এই পরীক্ষা শুধু ফাইলের পরিবর্তন শনাক্ত করে। এটি নথির আইনি সত্যতা প্রমাণ করে না।"
                : "This check detects changes to the uploaded bytes. It cannot establish legal authenticity."}
            </p>
          </section>
        )}
        {/* Chunks List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-brand-mint" />
              <span>
                {ui("Extracted Semantic Chunks (")}
                {chunks.length})
              </span>
            </h2>
            <span className="text-xs text-[var(--text-secondary)] font-mono flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-mint" />
              <span>{ui("Dimension: 384-dim Dense Normalized Embeddings")}</span>
            </span>
          </div>

          {chunks.map((chunk) => (
            <div
              key={chunk.id}
              className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-3 hemla-card"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2.5">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-brand-bright">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>
                    {ui("Chunk #")}
                    {chunk.chunk_index}
                  </span>
                  <span className="text-[var(--text-secondary)]">&bull;</span>
                  <span className="text-[var(--text-primary)]">
                    {ui("Page")} {chunk.page_number}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-2 py-0.5 rounded">
                  ~{chunk.token_count} {ui("Tokens")}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold text-brand-mint mb-1">
                  {chunk.section_title || "General Section"}
                </p>
                <p className="text-xs text-[var(--text-primary)] leading-relaxed bg-[var(--bg-elevated)] p-3.5 rounded-lg border border-[var(--border-color)]">
                  {chunk.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
