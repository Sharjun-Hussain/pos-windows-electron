import { BRAND, pageTitle } from "@/config/brand";
import SalesHistory from "@/components/sales/SalesHistory";
import { Suspense } from "react";
import { SalesHistorySkeleton } from "@/components/sales/SalesHistorySkeleton";

const page = () => {
  return (
    <Suspense fallback={<SalesHistorySkeleton />}>
      <SalesHistory />
    </Suspense>
  );
};

export default page;

export const metadata = {
  title: pageTitle("Sales History & Transaction Audits"),
  description: `Monitor and audit all historical transactions across your business locations with the ${BRAND.name} centralized sales history module.`,
};
