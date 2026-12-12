"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyCustomEcommerceRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/integrations/custom-ecommerce");
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <p className="text-xs text-slate-500 font-medium animate-pulse">Redirecting to /integrations/custom-ecommerce...</p>
    </div>
  );
}
