import React from "react";
import { useParams } from "next/navigation";
import ViewExpense from "@/components/expenses/ViewExpense";

export default function ExpenseDetailPage() {
  const { id } = useParams();
  return <ViewExpense id={id} />;
}
