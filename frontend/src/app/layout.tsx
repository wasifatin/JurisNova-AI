import AppShell from "@/components/AppShell";
import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/noto-sans-bengali/index.css";
import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { LanguageProvider } from "@/context/LanguageContext";

export const metadata: Metadata = {
  icons: { icon: "/jurisnova.png" },
  title: "JurisNova AI | Governance, Risk & Compliance Intelligence Platform",
  description:
    "Evidence-first, multi-agent governance intelligence system interpreting regulatory mandates, internal policies, and operational controls. AI Builders World Congress 2026 GovernanceIQ.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased">
        <ThemeProvider>
          <AuthProvider>
            <LanguageProvider>
              <AppShell>{children}</AppShell>
            </LanguageProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
