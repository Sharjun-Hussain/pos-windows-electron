import React from "react";
import { useParams } from "next/navigation";
import ProductionDetailView from "@/components/production/production-detail-view";

export default function ProductionDetailPage() {
  const { id } = useParams();
  return <ProductionDetailView orderId={id} />;
}
