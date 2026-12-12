import { Suspense } from "react";
import InvoiceDetailPage from "@/components/sales/InvoiceDetailPage";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Invoice Details & Receivables"),
  description: `Manage tax invoices, payment records, and customer balances with ${BRAND.name}.`,
};

export default function InvoiceViewPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <InvoiceDetailPage id={params?.id} />
    </Suspense>
  );
}
