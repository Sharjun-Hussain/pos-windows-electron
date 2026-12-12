"use client";

/**
 * Daraz v2 OAuth callback receiver.
 * Daraz redirects here after the seller approves: ?code=...&state=...
 * This page exchanges the code for tokens automatically.
 */
import { Suspense, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, RefreshCw } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

function CallbackInner() {
  const { data: session, status } = useSession();
  const params = useSearchParams();
  const code = params.get("code");
  const darazError = params.get("error") || params.get("msg");

  const [state, setState] = useState("working"); // working | done | fail
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (status !== "authenticated" || !session?.accessToken) return;
    if (darazError) { setState("fail"); setMsg(darazError); return; }
    if (!code) { setState("fail"); setMsg("Daraz didn't send a code. Please go back and try connecting again."); return; }
    let cancelled = false;
    (async () => {
      try {
        const region = localStorage.getItem("daraz_v2_region") || "LK";
        const res = await fetch(`${API}/daraz-v2/exchange-code`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ code, region })
        });
        const data = await res.json();
        if (cancelled) return;
        if (data.status === "success") setState("done");
        else { setState("fail"); setMsg(data.message || "Linking failed. The code may have expired — codes last ~30 minutes."); }
      } catch (e) {
        if (!cancelled) { setState("fail"); setMsg("Network error. Please try again."); }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#faf7f4] dark:bg-zinc-950">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-base">Linking your Daraz shop…</CardTitle>
          <CardDescription className="text-xs">Finishing the connection you started on Daraz.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-3 py-6 text-center">
          {status === "loading" || state === "working" ? (
            <><RefreshCw className="size-8 animate-spin text-muted-foreground" />
              <p className="text-sm font-medium">Please wait…</p></>
          ) : state === "done" ? (
            <><CheckCircle2 className="size-10 text-green-600" />
              <p className="text-sm font-bold">Your Daraz shop is linked!</p>
              <p className="text-xs text-muted-foreground">You can close this page and use the Daraz dashboard.</p>
              <Link href="/integrations/daraz-v2?tab=overview"><Button className="text-xs font-bold mt-2">Open Daraz dashboard</Button></Link></>
          ) : (
            <><XCircle className="size-10 text-red-500" />
              <p className="text-sm font-bold">Linking didn&apos;t work</p>
              <p className="text-xs text-muted-foreground">{msg}</p>
              <Link href="/integrations/daraz-v2?tab=settings"><Button variant="outline" className="text-xs font-bold mt-2">Back to Settings</Button></Link></>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DarazV2CallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><RefreshCw className="size-8 animate-spin text-muted-foreground" /></div>}>
      <CallbackInner />
    </Suspense>
  );
}
