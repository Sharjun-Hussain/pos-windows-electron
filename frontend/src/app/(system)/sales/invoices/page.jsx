import { Suspense } from "react";
import InvoicesList from "@/components/sales/InvoicesList";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Invoices & Receivables"),
  description: `Track billed sales, outstanding receivables and customer payments with ${BRAND.name}.`,
};

export default function InvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <InvoicesList />
    </Suspense>
  );
}
