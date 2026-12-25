"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sun, Moon, ArrowRight, FileText, Search, ClipboardCheck, Scale } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import QuickGuide from "@/components/QuickGuide";
import "./home.css";

export default function LandingPage() {
  const { language, toggleLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [step, setStep] = useState(1);
  const t = (en: string, bn: string) => (language === "bn" ? bn : en);
  const steps = [
    [
      t("Policy", "নীতিমালা"),
      t("Quarterly access reviews", "প্রতি তিন মাসে প্রবেশাধিকার যাচাই"),
      t(
        "“Each department must review staff access every quarter and retain a signed record.”",
        "“প্রতি তিন মাসে প্রতিটি বিভাগ কর্মীদের প্রবেশাধিকার যাচাই করে স্বাক্ষরিত নথি সংরক্ষণ করবে।”",
      ),
      t("Access policy · Section 4.2", "প্রবেশাধিকার নীতি · ধারা ৪.২"),
    ],
    [
      t("Evidence", "প্রমাণ"),
      t("One signature missing", "একটি স্বাক্ষর বাকি"),
      t(
        "The June register lists 12 departments. Eleven leads signed off. The finance entry is still blank.",
        "জুনের তালিকায় ১২টি বিভাগের মধ্যে ১১টির প্রধান স্বাক্ষর করেছেন। অর্থ বিভাগের ঘরটি এখনও ফাঁকা।",
      ),
      t("Access register · Page 3", "প্রবেশাধিকার তালিকা · পৃষ্ঠা ৩"),
    ],
    [
      t("Decision", "সিদ্ধান্ত"),
      t("Request confirmation", "নিশ্চিত হতে নথি চান"),
      t(
        "Ask Finance for the signed record before closing the review. A blank entry alone cannot tell us whether the check took place.",
        "পর্যালোচনা শেষ করার আগে অর্থ বিভাগের স্বাক্ষরিত নথি চান। শুধু ফাঁকা ঘর দেখে যাচাই হয়েছে কি না বোঝা যায় না।",
      ),
      t("Proposed action · Awaiting approval", "প্রস্তাবিত পদক্ষেপ · অনুমোদনের অপেক্ষায়"),
    ],
  ];
  return (
    <div className="home">
      <header>
        <div className="wrap">
          <Link href="/" className="word">
            <Image src="/jurisnova.png" width={38} height={38} alt="" />
            JurisNova AI
          </Link>
          <nav>
            <a href="#workflow">{t("How it works", "কাজের ধাপ")}</a>
            <a href="#guide">{t("Quick answers", "দ্রুত সহায়তা")}</a>
            <Link href="/audits">{t("Audit log", "নিরীক্ষা লগ")}</Link>
          </nav>
          <button aria-label={t("Switch theme", "থিম বদলান")} onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button className="lang" onClick={toggleLanguage}>
            {t("বাংলা", "English")}
          </button>
          <Link className="signin" href="/login">
            {t("Sign in", "প্রবেশ")}
          </Link>
        </div>
      </header>
      <main>
        <section className="wrap hero" id="problem">
          <div>
            <small>
              <Scale size={18} />
              {t("Governance & compliance", "সুশাসন ও বিধি পরিপালন")}
            </small>
            <h1>
              {t("Every finding", "প্রতিটি সিদ্ধান্তের")}
              <br />
              <em>{t("has a source.", "পেছনে প্রমাণ।")}</em>
            </h1>
            <p>
              {t(
                "Compare policies with regulations, trace each finding to the original text and see what still needs a reviewer’s attention.",
                "বিধির সঙ্গে আপনার নীতিমালা মিলিয়ে দেখুন। প্রতিটি ফলাফলের মূল সূত্র খুঁজুন আর জেনে নিন কোথায় আরও যাচাই দরকার।",
              )}
            </p>
            <div className="actions">
              <Link href="/compliance/analyze">
                {t("Start a review", "পর্যালোচনা শুরু করুন")}
                <ArrowRight size={18} />
              </Link>
              <a href="#guide">{t("Ask JurisNova", "প্রশ্ন করুন")}</a>
            </div>
          </div>
          <div className="folio" id="rag">
            <div className="folioTop">
              <FileText size={18} />
              {t("Sample review", "নমুনা পর্যালোচনা")}
              <span>JN / 042</span>
            </div>
            <div className="steps">
              {steps.map(([label], i) => (
                <button key={i} aria-pressed={step === i} onClick={() => setStep(i)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="paper" aria-live="polite">
              <small>{steps[step][3]}</small>
              <h2>{steps[step][1]}</h2>
              <p>{steps[step][2]}</p>
              {step === 1 && (
                <div className="marks" aria-hidden>
                  {Array.from({ length: 12 }, (_, i) => (
                    <i key={i} />
                  ))}
                </div>
              )}
            </div>
            <button className="next" onClick={() => setStep((step + 1) % 3)}>
              {t("View", "দেখুন")} · {steps[(step + 1) % 3][0]}
              <ArrowRight size={17} />
            </button>
          </div>
        </section>
        <section id="workflow">
          <div className="wrap" id="agents">
            <h2>{t("From policy to action", "নীতিমালা থেকে করণীয়")}</h2>
            <div className="columns">
              {[
                [
                  t("Read the rules", "বিধি বুঝুন"),
                  t(
                    "Upload a document and choose the rules that apply to your review.",
                    "নথি আপলোড করুন। কোন বিধি অনুযায়ী যাচাই করবেন তা বেছে নিন।",
                  ),
                ],
                [
                  t("Check the evidence", "প্রমাণ মিলিয়ে নিন"),
                  t(
                    "Follow citations to see which controls have support and where records are missing.",
                    "তথ্যসূত্র ধরে দেখুন কোন ব্যবস্থার পক্ষে প্রমাণ আছে আর কোথায় নথির ঘাটতি রয়েছে।",
                  ),
                ],
                [
                  t("Assign the next step", "দায়িত্ব দিন"),
                  t(
                    "Review proposed changes, assign an owner and track the work through verification.",
                    "প্রস্তাবিত সংশোধন যাচাই করে দায়িত্ব দিন। কাজ শেষ হলে প্রমাণ দেখে নিশ্চিত হোন।",
                  ),
                ],
              ].map(([title, desc], i) => {
                const Icon = [FileText, Search, ClipboardCheck][i];
                return (
                  <article key={i}>
                    <Icon />
                    <h3>{title}</h3>
                    <p>{desc}</p>
                  </article>
                );
              })}
            </div>
            <Link href="/dashboard">
              {t("Open dashboard", "ড্যাশবোর্ড দেখুন")} <ArrowRight size={17} />
            </Link>
          </div>
        </section>
        <section id="guide" className="wrap">
          <h2>{t("Ask JurisNova", "জুরিসনোভাকে প্রশ্ন করুন")}</h2>
          <p>
            {t(
              "Pick a question for an instant answer. No account or API key needed.",
              "প্রশ্ন বেছে নিলেই উত্তর পাবেন। অ্যাকাউন্ট বা এপিআই কী লাগবে না।",
            )}
          </p>
          <QuickGuide />
        </section>
      </main>
      <footer className="wrap">
        JurisNova AI{" "}
        <Link href="/assistant">
          {t("Open assistant", "সহায়ক খুলুন")}
          <ArrowRight size={16} />
        </Link>
      </footer>
    </div>
  );
}
