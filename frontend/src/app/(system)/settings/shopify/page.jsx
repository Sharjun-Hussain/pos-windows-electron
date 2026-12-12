"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyShopifyRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/integrations/shopify");
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <p className="text-xs text-slate-500 font-medium animate-pulse">Redirecting to /integrations/shopify...</p>
    </div>
  );
}
