import React from "react";
import { Navigate, useParams } from "react-router-dom";

export default function PromotionDetailPage() {
  const { id } = useParams();
  return <Navigate to={`/promotions/${id}/edit`} replace />;
}
