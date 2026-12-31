"use client";

import { Suspense } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import SubscriptionPage from "@/components/subscription/SubscriptionPage";

export default function Page() {
  const [searchParams] = useSearchParams();
  const upgrade = searchParams.get("upgrade");
  if (upgrade) {
    return (
      <Navigate
        to={`/subscription/change-plan?upgrade=${encodeURIComponent(upgrade)}`}
        replace
      />
    );
  }
  return (
    <Suspense>
      <SubscriptionPage />
    </Suspense>
  );
}
