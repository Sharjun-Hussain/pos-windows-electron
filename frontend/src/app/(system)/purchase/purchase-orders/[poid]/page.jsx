import React from "react";
import { useParams } from "next/navigation";
import PurchaseOrderDetailClient from "./PurchaseOrderDetailClient";

export default function Page() {
  const { poid } = useParams();
  return <PurchaseOrderDetailClient params={{ poid }} />;
}
