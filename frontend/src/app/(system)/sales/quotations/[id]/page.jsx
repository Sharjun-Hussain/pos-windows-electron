import { Suspense } from "react";
import QuotationDetailPage from "@/components/sales/QuotationDetailPage";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Quotation Details"),
  description: `View and manage sales quotation with ${BRAND.name}.`,
};

export default function QuotationViewPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <QuotationDetailPage id={params.id} />
    </Suspense>
  );
}
