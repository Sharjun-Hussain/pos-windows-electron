"use client";

import { useParams } from "next/navigation";
import ProductionCompletionSheet from "@/components/production/production-completion-sheet";

export default function CompleteProductionOrderPage() {
  const { id } = useParams();
  return <ProductionCompletionSheet orderId={id} />;
}
