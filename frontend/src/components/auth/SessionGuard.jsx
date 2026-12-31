"use client";

import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { SPLASH_EXIT_MS, SplashLoader } from "@/components/common/SplashLoader";
import { useSettingsStore } from "@/store/useSettingsStore";

export default function SessionGuard({ children }) {
  const { status } = useSession();
  const localSession = useSettingsStore((s) => s.session);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setIsOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const hasOfflineSession = isOffline && Boolean(localSession?.accessToken);

  useEffect(() => {
    if (hasOfflineSession) return;
    // If we are unauthenticated and not already on the login page, redirect to login
    const publicPaths = [
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
      "/verify-token",
      "/privacy-policy",
      "/terms-and-conditions",
    ];
    if (status === "unauthenticated" && !publicPaths.includes(pathname)) {
      const returnUrl = pathname + window.location.search;
      router.push(`/login?redirect=${encodeURIComponent(returnUrl)}`);
    }
  }, [status, pathname, router, hasOfflineSession]);

  // Don't render protected routes until we know the auth status
  // This prevents background fetches (like GlobalSettingsObserver) from firing
  // requests before the session is fully hydrated on the client.
  const publicPaths = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-token",
    "/privacy-policy",
    "/terms-and-conditions",
  ];
  const isChecking =
    status === "loading" &&
    !publicPaths.includes(pathname) &&
    !hasOfflineSession;

  // Keep the splash mounted briefly after the check so it can fade out over the
  // page instead of being cut off.
  const [splashMounted, setSplashMounted] = useState(isChecking);
  if (isChecking && !splashMounted) setSplashMounted(true);

  useEffect(() => {
    if (isChecking || !splashMounted) return;
    const timer = setTimeout(() => setSplashMounted(false), SPLASH_EXIT_MS);
    return () => clearTimeout(timer);
  }, [isChecking, splashMounted]);

  return (
    <>
      {isChecking ? null : children}
      {splashMounted && (
        <SplashLoader text="Preparing your workspace" leaving={!isChecking} />
      )}
    </>
  );
}
