"use client";

import { Check, Moon, Sun } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import AuthBeams from "./AuthBeams";

// Theme Toggle
const ThemeToggle = memo(() => {
  const { toggleTheme } = useThemeTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={toggleTheme}
      className="rounded-full w-10 h-10 transition-colors shadow-md cursor-pointer bg-white/80 hover:bg-white text-slate-800 backdrop-blur-md border border-black/10 dark:border-white/20 dark:bg-slate-900/70 dark:hover:bg-slate-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111110]"
      title="Toggle theme"
      aria-label="Toggle color theme"
    >
      <Sun className="hidden h-4 w-4 text-amber-400 dark:block" />
      <Moon className="h-4 w-4 text-slate-700 dark:hidden" />
    </Button>
  );
});
ThemeToggle.displayName = "ThemeToggle";

const FEATURES = [
  "Role-based access for every team",
  "Two-factor authentication by default",
  "Every change written to the audit log",
];

// Routed light lives in ./AuthBeams: every vertex sits on a 64px grid
// intersection, so the beams turn exactly where the background grid turns.

const cardBg = "bg-white/70 dark:bg-slate-950/60";
const cardBorder = "border-black/10 dark:border-white/15";
const textPrimary = "text-slate-900 dark:text-white";
const textSecondary = "text-slate-500 dark:text-slate-300";
const textTertiary = "text-slate-500 dark:text-slate-400";

const AuthLayout = memo(
  ({
    children,
    title,
    description,
    stats,
    isRedirecting,
    customLeft = null,
    headerCenter = null,
    headerRight = null,
    cardWidth = "max-w-[460px]",
    wide = false,
    logoPosition = "card", // "card" (centered above card) or "topbar" (in top navigation bar)
  }) => {
    const isCustomMode = Boolean(title && !title.includes(BRAND.name));

    return (
      <div className="relative min-h-dvh w-full font-sans antialiased selection:bg-[#004ac6] selection:text-white flex flex-col bg-[#f7f7f5] text-slate-900 dark:bg-[#111110] dark:text-slate-200">
        {/* BRAND GRADIENT BACKGROUND */}
        <div
          className="absolute inset-0 z-0 overflow-hidden"
          style={{ background: "var(--auth-bg)" }}
          aria-hidden="true"
        >
          {/* soft brand glows */}
          <div
            className="pointer-events-none absolute -left-40 -top-48 h-[520px] w-[520px] rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-normal"
            style={{ background: "var(--auth-glow-1)" }}
          />
          <div
            className="pointer-events-none absolute -right-40 top-1/4 h-[560px] w-[560px] rounded-full blur-[130px] mix-blend-multiply dark:mix-blend-normal"
            style={{ background: "var(--auth-glow-2)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-48 left-1/3 h-[420px] w-[420px] rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-normal"
            style={{ background: "var(--auth-glow-3)" }}
          />

          {/* grid + travelling light beams, faded toward the edges */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              maskImage: "var(--auth-mask)",
              WebkitMaskImage: "var(--auth-mask)",
              backgroundImage:
                "linear-gradient(to right, var(--auth-grid) 1px, transparent 1px), linear-gradient(to bottom, var(--auth-grid) 1px, transparent 1px)",
              backgroundSize: "64px 64px",
            }}
          >
            <AuthBeams />
          </div>
        </div>

        {/* TOP ACTIONS (Theme Toggle & Header Actions) */}
        <header className="relative z-10 w-full flex items-center justify-between px-4 sm:px-8 lg:px-12 py-3 sm:py-4 pointer-events-auto">
          <div className="flex-1 flex items-center">
            {logoPosition === "topbar" && (
              <Link
                href="/"
                className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 rounded-xl transition-transform hover:scale-105 active:scale-95 inline-flex items-center gap-2.5"
                title={BRAND.name}
                aria-label={BRAND.name}
              >
                <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl p-1.5 flex items-center justify-center shadow-sm bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-black/10 dark:border-white/15">
                  <Image
                    src={BRAND.icon || BRAND.logo}
                    alt={BRAND.name}
                    width={32}
                    height={32}
                    priority
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="hidden sm:inline-block font-bold text-sm text-slate-900 dark:text-white tracking-tight">
                  {BRAND.name}
                </span>
              </Link>
            )}
          </div>

          {headerCenter && (
            <div className="flex flex-1 justify-center px-1 sm:px-2">
              {headerCenter}
            </div>
          )}

          <div className="flex items-center gap-2 flex-1 justify-end">
            {headerRight}
            <ThemeToggle />
          </div>
        </header>

        {/* MAIN BODY */}
        {wide ? (
          <main className="relative z-10 w-full flex-1 flex flex-col items-center justify-start sm:justify-center px-4 sm:px-8 lg:px-12 py-6 pointer-events-auto">
            <div
              className={`w-full max-w-6xl transition-all duration-300 ${
                isRedirecting
                  ? "opacity-0 translate-y-3"
                  : "opacity-100 translate-y-0"
              }`}
            >
              {children}
            </div>
          </main>
        ) : (
          <main className="relative z-10 w-full flex-1 flex items-center justify-center px-4 sm:px-8 lg:px-12 xl:px-16 py-8">
            <div className="w-full max-w-[1180px] flex items-center justify-center gap-10 lg:gap-16">
              {/* LEFT SIDE SHOWCASE (Commented out)
              <div className="hidden lg:flex flex-col justify-center max-w-[500px] xl:max-w-[540px] pointer-events-auto pr-6">
                {customLeft ? (
                  customLeft
                ) : isCustomMode ? (
                  <div>
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-medium tracking-wide uppercase mb-4 w-fit border bg-black/5 border-black/10 text-slate-700 dark:bg-white/10 dark:border-white/15 dark:text-slate-200`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#004ac6] dark:bg-blue-400" />
                      <span>Account security</span>
                    </div>
                    <h2
                      className={`text-[30px] xl:text-[36px] font-semibold tracking-tight leading-[1.15] mb-3 whitespace-pre-line ${textPrimary}`}
                    >
                      {title}
                    </h2>
                    <p
                      className={`text-[15px] leading-relaxed mb-6 max-w-[460px] ${textSecondary}`}
                    >
                      {description}
                    </p>
                    {stats && (
                      <div className="grid grid-cols-2 gap-3 pt-4 border-t border-black/10 dark:border-white/10">
                        {stats.map((s, idx) => (
                          <div
                            key={s.label || `stat-${idx}`}
                            className="flex flex-col p-3 rounded-lg bg-white/60 border border-black/10 dark:bg-white/5 dark:border-white/10"
                          >
                            <span
                              className={`font-semibold text-[15px] ${textPrimary}`}
                            >
                              {s.value}
                            </span>
                            <span
                              className={`text-[12px] font-medium ${textTertiary}`}
                            >
                              {s.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <div
                      className={`mb-5 inline-flex items-center gap-2.5 rounded-full px-3 py-1.5 backdrop-blur-md border border-black/10 bg-white/70 dark:border-white/15 dark:bg-white/[0.06]`}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#004ac6] dark:bg-blue-400" />
                      <span
                        className={`font-medium text-[11px] uppercase tracking-[0.12em] text-slate-600 dark:text-slate-200`}
                      >
                        Finance &middot; Sales &middot; Inventory &middot; HR
                        &middot; CRM
                      </span>
                    </div>

                    <h2
                      className={`text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] xl:text-[42px] ${textPrimary}`}
                    >
                      Your entire business,
                      <span className="block bg-clip-text pb-1 text-transparent bg-gradient-to-r from-[#0f3b8f] via-[#1a56db] to-[#2563eb] dark:from-[#e8f1ff] dark:via-[#c7dcff] dark:to-[#8fb8ff]">
                        in one place.
                      </span>
                    </h2>

                    <p
                      className={`mt-4 max-w-[470px] text-[15px] leading-[1.7] ${textSecondary}`}
                    >
                      Billing, stock, payroll and customers all read from the
                      same records, so every report agrees.
                    </p>

                    <ul className="mt-7 space-y-3">
                      {FEATURES.map((feature) => (
                        <li
                          key={feature}
                          className={`flex items-center gap-2.5 text-[14px] ${textSecondary}`}
                        >
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <Check className="h-3 w-3" strokeWidth={2.5} />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              */}

              <div
                className={`w-full ${cardWidth} pointer-events-auto transition-opacity duration-300 flex flex-col items-center ${
                  isRedirecting
                    ? "opacity-0 pointer-events-none"
                    : "opacity-100"
                }`}
              >
                {/* Centered Brand Icon above Card (only when logoPosition === "card") */}
                {logoPosition === "card" && (
                  <Link
                    href="/"
                    className="mb-6 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40 rounded-2xl transition-transform hover:scale-105 active:scale-95"
                    title={BRAND.name}
                    aria-label={BRAND.name}
                  >
                    <div className="relative w-12 h-12 rounded-2xl p-2 flex items-center justify-center shadow-lg bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border border-black/10 dark:border-white/15">
                      <Image
                        src={BRAND.icon || BRAND.logo}
                        alt={BRAND.name}
                        width={40}
                        height={40}
                        priority
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </Link>
                )}

                <div className="w-full">
                  {children}
                </div>
              </div>
            </div>
          </main>
        )}

        {/* BOTTOM AMBIENT FOOTER */}
        <footer className="relative z-10 w-full text-center text-[12px] pointer-events-auto pb-4 pt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
          <span>
            &copy; {new Date().getFullYear()} {BRAND.companyLegalName}. All
            rights reserved.
          </span>
          <span className="hidden sm:inline opacity-30">&bull;</span>
          <div className="flex items-center gap-3">
            <Link
              href="/privacy-policy"
              className="hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
            >
              Terms of Service
            </Link>
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004ac6]/40"
            >
              Support
            </a>
          </div>
        </footer>
      </div>
    );
  },
);

AuthLayout.displayName = "AuthLayout";

export default AuthLayout;
