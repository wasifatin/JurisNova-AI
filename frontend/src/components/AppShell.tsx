"use client";

import { API_BASE_URL } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (["/", "/login", "/register", "/_not-found"].includes(pathname)) return children;
  return <Workspace pathname={pathname}>{children}</Workspace>;
}

function Workspace({ children, pathname }: { children: React.ReactNode; pathname: string }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    setMobileMenuOpen(false);
    setFailure(null);
  }, [pathname]);

  const { language } = useLanguage();
  const bn = language === "bn";
  const [failure, setFailure] = useState<{
    message: string;
    read: boolean;
  } | null>(null);
  const [mode, setMode] = useState<"demo" | "live" | "rules" | "offline" | "checking">("checking");
  useEffect(() => {
    const report = (e: Event) => setFailure((e as CustomEvent).detail);
    window.addEventListener("jurisnova:error", report);
    let active = true;
    const check = async () => {
      try {
        const response = await fetch(API_BASE_URL + "/health", {
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        const info = await response.json();
        if (active)
          setMode(
            !response.ok || info.status !== "healthy"
              ? "offline"
              : info.demo_mode
                ? "demo"
                : info.llm_runtime?.inference_mode === "live_llm"
                  ? "live"
                  : "rules",
          );
      } catch {
        if (active) setMode("offline");
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("jurisnova:error", report);
    };
  }, []);
  const demoPage = /^\/(twin|signals|actions|reports|projects|budget|citizen-insights|procurement)(\/|$)/.test(
    pathname,
  );
  const labels = {
    demo: bn ? "ডেমো · নমুনা তথ্য" : "Demo · Includes synthetic data",
    live: bn ? "অনলাইন · লাইভ এআই" : "Online · Live AI configured",
    rules: bn ? "স্থানীয় বিশ্লেষণ" : "Local analysis",
    offline: bn ? "অফলাইন · সংযোগ নেই" : "Offline · Service unavailable",
    checking: bn ? "সংযোগ পরীক্ষা চলছে" : "Checking connection…",
  };

  return (
    <div className="workspace flex min-h-screen bg-[var(--bg-primary)]">
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:flex shrink-0 sticky top-0 h-dvh">
        <Sidebar demo={mode === "demo"} />
      </div>

      {/* Mobile / Tablet Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
          />
          {/* Drawer */}
          <div className="relative w-64 max-w-[80vw] h-full z-10 shadow-2xl animate-fade-slide-up">
            <Sidebar demo={mode === "demo"} onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Region */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />
        <main
          key={pathname}
          className="flex-1 w-full min-w-0 max-w-[1560px] mx-auto p-4 sm:p-6 xl:p-9 section-enter"
        >
          <div role="status" className="runtime mb-3 text-xs font-medium text-[var(--text-secondary)]">
            {labels[mode]}
          </div>
          {failure && (
            <div
              role="alert"
              className="fixed bottom-4 right-4 z-[10000] flex max-w-[92vw] flex-wrap items-center gap-3 rounded-lg border border-red-400 bg-[var(--bg-card)] p-4 text-sm shadow-xl"
            >
              <span>
                {bn ? "অনুরোধ ব্যর্থ" : "Request failed"} · {failure.message}
              </span>
              {failure.read && (
                <button className="underline" onClick={() => location.reload()}>
                  {bn ? "আবার চেষ্টা করুন" : "Retry"}
                </button>
              )}
              <button onClick={() => setFailure(null)}>{bn ? "বন্ধ করুন" : "Dismiss"}</button>
            </div>
          )}
          {demoPage && mode !== "demo" ? (
            <p>
              {mode === "checking"
                ? labels.checking
                : bn
                  ? "নমুনা তথ্যের জন্য ডেমো চালু করুন"
                  : "This workspace uses synthetic data and requires demo mode."}
            </p>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
