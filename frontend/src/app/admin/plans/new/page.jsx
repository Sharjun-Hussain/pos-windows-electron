"use client";

import { useSearchParams } from "react-router-dom";
import PlanEditor from "@/components/admin/plans/PlanEditor";

export default function NewPlanPage() {
  const [searchParams] = useSearchParams();
  const from = searchParams.get("from");
  return <PlanEditor from={from || null} />;
}
