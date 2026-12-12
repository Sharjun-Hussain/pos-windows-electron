"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ExternalLink, ShieldCheck } from "lucide-react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";

export default function CrmSsoRedirectPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [error, setError] = useState(null);
  const [ssoUrl, setSsoUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }

    const fetchTransferToken = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api/v1';
        const res = await fetch(`${apiUrl}/auth/crm-sso`, {
          headers: {
            "Authorization": `Bearer ${session?.user?.accessToken || session?.accessToken}`,
          }
        });
        
        if (!res.ok) {
          throw new Error("Failed to generate transfer token");
        }
        
        const data = await res.json();
        const token = data.data?.token || data.token;
        
        if (token) {
          const rawToken = token;
          const crmUrlBase = process.env.NEXT_PUBLIC_CRM_URL || 'http://localhost:3000';
          const crmUrl = `${crmUrlBase}/auth/sso?token=${encodeURIComponent(rawToken)}`;
          
          setSsoUrl(crmUrl);
          setIsLoading(false);
          // Optional: we can automatically open it if we want, but browser pop-up blockers 
          // usually block window.open() when not triggered directly by user gesture.
        } else {
          throw new Error("Invalid token payload received from SSO provider");
        }
      } catch (err) {
        console.error(err);
        setError(err.message || "Failed to initialize SSO Sequence");
        setIsLoading(false);
      }
    };

    fetchTransferToken();
  }, [status, session, router]);

  if (error) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center gap-4 text-center">
        <div className="rounded-full bg-destructive/10 p-4">
          <Loader2 className="h-8 w-8 text-destructive" />
        </div>
        <h2 className="text-xl font-bold">SSO Handshake Failed</h2>
        <p className="text-muted-foreground">{error}</p>
        <button 
          onClick={() => router.push("/")}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-primary-foreground font-medium"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[80vh] flex-col items-center justify-center gap-6 text-center">
      <div className="rounded-full bg-emerald-500/10 p-5 shadow-sm border border-emerald-500/20">
        <ShieldCheck className="h-10 w-10 text-emerald-600" />
      </div>
      <div className="max-w-md space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">Chatwoot CRM Secure Access</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Your secure Single Sign-On session was successfully verified. You can now securely access the Customer Relationship Management module.
        </p>
      </div>
      
      <div className="pt-4 flex flex-col items-center gap-3">
        <Button
          size="lg"
          onClick={() => {
            if (ssoUrl) window.open(ssoUrl, '_blank');
          }}
          disabled={isLoading}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-6 font-semibold shadow-md active:translate-y-0.5"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Establishing Session...</span>
            </>
          ) : (
            <>
              <span>Open CRM Module</span>
              <ExternalLink className="h-5 w-5" />
            </>
          )}
        </Button>
        {!isLoading && (
          <p className="text-xs text-muted-foreground font-medium">
            Opens in a new secure window
          </p>
        )}
      </div>
    </div>
  );
}
