"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

export default function IntroVideo({ onComplete }: { onComplete: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onComplete);
  const { language } = useLanguage();
  const { theme } = useTheme();
  useEffect(() => {
    done.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    const clip = video.current;
    if (!clip || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done.current();
      return;
    }
    let active = true;
    const finish = () => {
      if (active) {
        active = false;
        done.current();
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    const timeout = window.setTimeout(finish, 20000);
    window.addEventListener("keydown", escape);
    clip.onended = clip.onerror = finish;
    clip.play().catch(finish);
    return () => {
      active = false;
      clearTimeout(timeout);
      window.removeEventListener("keydown", escape);
      clip.onended = clip.onerror = null;
      clip.pause();
    };
  }, []);
  return (
    <button type="button" autoFocus onClick={onComplete} className="intro">
      <svg width="0" height="0" aria-hidden="true">
        <filter id="intro-palette" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values={
              theme === "light"
                ? "0 -.79 -.13 0 .965  0 -.48 -.15 0 .965  0 -.56 -.065 0 .945  0 0 0 1 0"
                : ".37 .03 .36 0 .047  .07 .72 .06 0 .098  .07 .48 .24 0 .137  0 0 0 1 0"
            }
          />
        </filter>
      </svg>
      <video ref={video} src="/intro.mp4" muted playsInline preload="auto" aria-hidden="true" />
      <span>
        <Image alt="" width={34} height={34} src="/jurisnova.png" />
        JurisNova AI
      </span>
      <strong>
        {language === "bn" ? "ড্যাশবোর্ডে যান" : "Continue to dashboard"} <ArrowRight size={17} />
      </strong>
    </button>
  );
}
