import React from "react";
import { useParams } from "next/navigation";
import ReturnDetails from "@/components/purchase/returns/ReturnDetails";

export default function Page() {
  const { id } = useParams();
  return <ReturnDetails id={id} />;
}
