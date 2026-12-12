"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ShopifyError({ error, reset }) {
  useEffect(() => {
    console.error("[RouteError:integrations/shopify]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="text-lg font-bold">Shopify sync failed to load</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {error?.message || "Could not fetch Shopify products."}
      </p>
      <Button onClick={() => reset()}>Try again</Button>
    </div>
  );
}
