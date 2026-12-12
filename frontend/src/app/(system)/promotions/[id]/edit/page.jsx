"use client";

import { useParams } from "next/navigation";

import PromotionForm from "@/components/promotions/promotion-form";

export default function EditPromotionPage() {
  const params = useParams();
  return <PromotionForm promotionId={params.id} />;
}
