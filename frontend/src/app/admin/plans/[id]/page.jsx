"use client";

import { useParams } from "react-router-dom";
import PlanEditor from "@/components/admin/plans/PlanEditor";

export default function EditPlanPage() {
  const { id } = useParams();
  return <PlanEditor key={id} id={id} />;
}
