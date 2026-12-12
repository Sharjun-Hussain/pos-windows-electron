import { Suspense } from "react";
import QuotationsList from "@/components/sales/QuotationsList";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Quotations"),
  description: `Manage draft quotations and convert them into sales orders or invoices with ${BRAND.name}.`,
};

export default function QuotationsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <QuotationsList />
    </Suspense>
  );
}
