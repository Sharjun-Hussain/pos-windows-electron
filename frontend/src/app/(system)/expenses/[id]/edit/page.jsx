import React from "react";
import { useParams } from "next/navigation";
import EditExpense from "@/components/expenses/EditExpense";

export default function EditExpensePage() {
  const { id } = useParams();
  return <EditExpense id={id} />;
}
