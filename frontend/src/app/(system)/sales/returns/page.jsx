import { BRAND, pageTitle } from "@/config/brand";
import SalesReturnHistoryPage from "@/components/sales/SalesReturnHistory";
import React, { Suspense } from "react";
import { SalesHistorySkeleton } from "@/components/sales/SalesHistorySkeleton";

const page = () => {
  return (
    <Suspense fallback={<SalesHistorySkeleton />}>
      <SalesReturnHistoryPage />
    </Suspense>
  );
};

export default page;

export const metadata = {
  title: pageTitle("Sales Returns & Refund Audits"),
  description: `Manage and audit customer returns, track refund history, and maintain inventory accuracy with the ${BRAND.name} centralized sales return module.`,
};
