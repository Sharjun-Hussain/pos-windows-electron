"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Failed, Waiting } from "@/components/profile/parts";
import ChoosePlan from "./ChoosePlan";
import { usePlan } from "./PlanContext";

export default function ChangePlanPage() {
  const router = useRouter();
  const upgrade = useSearchParams().get("upgrade");
  const { data: now, failed, load } = usePlan();
  // Only the shop's owner can ask for another plan.
  const barred = Boolean(now) && (!now.is_owner || now.is_master);
  useEffect(() => {
    if (barred) router.replace("/subscription");
  }, [barred, router]);

  return (
    <div className="@container w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {now && !barred ? (
        <ChoosePlan
          key={upgrade}
          now={now}
          upgrade={upgrade}
          onDone={() => router.push("/subscription")}
        />
      ) : failed ? (
        <Failed onRetry={load} />
      ) : (
        <Waiting rows={4} />
      )}
    </div>
  );
}
