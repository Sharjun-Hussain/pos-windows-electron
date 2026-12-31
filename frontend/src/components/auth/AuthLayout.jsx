"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { memo } from "react";
import codeskLogo from "@/assets/codesk-logo.webp";
import { BRAND } from "@/config/brand";
import { useThemeTransition } from "@/hooks/use-theme-transition";
import ShopScene from "./ShopScene";
import "./auth.css";

// Font is loaded via @font-face in auth.css for Vite/Electron compatibility.
export const authFont = { variable: "" };

const ThemeToggle = memo(() => {
  const { toggleTheme } = useThemeTransition();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="au-theme"
      title="Toggle theme"
      aria-label="Toggle color theme"
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </button>
  );
});
ThemeToggle.displayName = "ThemeToggle";

/**
 * The frame of every login and signup screen: a picture and the form.
 * scene: what the shop shows. art: another picture in its place.
 */
export default function AuthLayout({
  children,
  scene,
  art,
  headerRight = null,
  wide = false,
}) {
  return (
    <div className={`au ${authFont.variable}${wide ? " is-wide" : ""}`}>
      {art || <ShopScene {...scene} />}
      <div className="au-side">
        <header className="au-head">
          <Link href="/" className="au-logo" aria-label={BRAND.name}>
            {/* biome-ignore lint/performance/noImgElement: a 7 KB logo, no resizing needed */}
            <img src={codeskLogo} alt="" width="38" height="24" />
            {BRAND.name}
          </Link>
          <div>
            {headerRight}
            <ThemeToggle />
          </div>
        </header>
        <main className="au-main">{children}</main>
        <footer className="au-foot">
          <span>
            &copy; {new Date().getFullYear()} {BRAND.companyLegalName}
          </span>
          <Link href="/privacy-policy">Privacy</Link>
          <Link href="/terms-and-conditions">Terms</Link>
          <a href={`mailto:${BRAND.supportEmail}`}>Support</a>
        </footer>
      </div>
    </div>
  );
}
