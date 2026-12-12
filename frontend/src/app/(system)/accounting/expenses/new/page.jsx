import React from "react";
import { useSearchParams } from "next/navigation";
import CreateExpense from "@/components/expenses/create-expense";

export default function Page() {
  const searchParams = useSearchParams();
  const raw = searchParams.get("origin");
  const origin = raw === "daraz" ? "daraz" : "pos";
  return <CreateExpense defaultOrigin={origin} />;
}
