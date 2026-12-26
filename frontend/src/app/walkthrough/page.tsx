"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";

type Example = {
  source: string;
  reviews: { code: string; status: string; page: number | null; excerpt: string | null }[];
};

export default function Walkthrough() {
  const { language } = useLanguage();
  const t = (en: string, bn: string) => (language === "bn" ? bn : en);
  const [example, setExample] = useState<Example | null>(null);
  const [error, setError] = useState(false);
  const [choice, setChoice] = useState(0);
  const [decision, setDecision] = useState(false);
  useEffect(() => {
    apiFetch<Example>("/dashboard/walkthrough")
      .then(setExample)
      .catch(() => setError(true));
  }, []);
  const result = example?.reviews[choice];
  const prompts = [
    t("Does the policy specify encryption at rest?", "সংরক্ষিত তথ্য এনক্রিপ্ট করার নির্দেশ কি নীতিতে আছে?"),
    t("Does it require notifying the ICO within 72 hours?", "৭২ ঘণ্টার মধ্যে আইসিওকে জানানোর নির্দেশ কি আছে?"),
  ];
  const box = "rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-4";
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <p className="font-semibold text-sm text-brand-mint">
        {t(
          "Guided sample review · Local analysis · Fictional data",
          "নমুনা পর্যালোচনা · স্থানীয় বিশ্লেষণ · কাল্পনিক তথ্য",
        )}
      </p>
      <h1 className="text-3xl font-semibold">
        {t("What does the evidence support?", "প্রমাণ থেকে কী জানা যায়?")}
      </h1>
      <p>
        {t(
          "Compare two questions against one bundled policy. Your practice decisions stay on this screen and never change the shared register.",
          "একই নমুনা নীতির ভিত্তিতে দুটি প্রশ্ন যাচাই করুন। অনুশীলনের সিদ্ধান্ত মূল নিবন্ধনে সংরক্ষিত হবে না।",
        )}
      </p>
      <div className="grid md:grid-cols-2 gap-3">
        {prompts.map((q, i) => (
          <button
            key={i}
            aria-pressed={choice === i}
            className={
              "text-left p-4 rounded-xl border font-semibold " +
              (choice === i ? "border-teal-500 bg-teal-500/10" : "border-[var(--border-color)]")
            }
            onClick={() => {
              setChoice(i);
              setDecision(false);
            }}
          >
            0{i + 1} · {q}
          </button>
        ))}
      </div>
      {result && example ? (
        <section className={box} aria-live="polite">
          <h2 className="font-bold text-xl">
            {result.excerpt
              ? t("Policy evidence found", "নীতিতে প্রমাণ পাওয়া গেছে")
              : t("Insufficient evidence", "প্রমাণ অপর্যাপ্ত")}
          </h2>
          <p className="text-sm break-words">
            {example.source}
            {result.page && " · " + t("Page ", "পৃষ্ঠা ") + result.page}
          </p>
          {result.excerpt && (
            <blockquote className="border-l-4 border-teal-500 pl-4 leading-7">{result.excerpt}</blockquote>
          )}
          <p>
            {result.excerpt
              ? t(
                  "The policy specifies a control. Ask for a dated configuration report before confirming it operates.",
                  "নীতিতে নিয়ন্ত্রণের উল্লেখ আছে। বাস্তব প্রয়োগ নিশ্চিত করতে তারিখসহ কনফিগারেশন প্রতিবেদন চান।",
                )
              : t(
                  "An erasure deadline cannot establish a breach reporting duty. Ask for the incident notification procedure.",
                  "তথ্য মোছার সময়সীমা দিয়ে লঙ্ঘনের খবর দেওয়ার নিয়ম প্রমাণ করা যায় না। ঘটনার প্রতিবেদন পদ্ধতি চান।",
                )}
          </p>
          <button
            className="rounded-lg bg-teal-700 text-white font-semibold px-4 py-3"
            onClick={() => setDecision(!decision)}
          >
            {decision
              ? t("Reset practice decision", "অনুশীলন আবার শুরু করুন")
              : t("Request supporting evidence", "সহায়ক প্রমাণ চান")}
          </button>
          {decision && (
            <p role="status">
              {t(
                "Practice only · Awaiting evidence from the control owner. Approval withheld.",
                "অনুশীলন · দায়িত্বপ্রাপ্ত ব্যক্তির প্রমাণের অপেক্ষায়। অনুমোদন স্থগিত।",
              )}
            </p>
          )}
        </section>
      ) : (
        <p role="status">
          {error
            ? t("This exercise requires the demo API.", "এই অনুশীলনের জন্য ডেমো এপিআই প্রয়োজন।")
            : t("Checking the policy…", "নীতি যাচাই চলছে…")}
        </p>
      )}
      <div className={box}>
        <h2 className="font-bold">{t("Next, check the file itself", "এবার ফাইলটি যাচাই করুন")}</h2>
        <p>
          {t(
            "In the shared library, compare Removal Record with the edited Access Log. SHA-256 checks whether bytes match a reference. It cannot prove who wrote the document.",
            "নথি সংগ্রহে Removal Record ও পরিবর্তিত Access Log যাচাই করুন। SHA-256 ফাইলের বাইটের মিল পরীক্ষা করে। এটি লেখকের পরিচয় প্রমাণ করে না।",
          )}
        </p>
        <Link className="underline font-semibold" href="/documents">
          {t("Open shared library", "নথি সংগ্রহ খুলুন")} →
        </Link>
      </div>
    </div>
  );
}
