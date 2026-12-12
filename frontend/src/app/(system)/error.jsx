"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default function SystemError({ error, reset }) {
  useEffect(() => {
    console.error("[RouteError:(system)]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-600">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <div>
        <h2 className="text-lg font-bold">This section failed to load</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {error?.message || "Please retry. If it persists, contact support."}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={() => reset()}>Try again</Button>
        <Button variant="outline" onClick={() => (window.location.hash = "#/")}>
          Go to dashboard
        </Button>
      </div>
    </div>
  );
}
