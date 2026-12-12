import { Suspense } from "react";
import SalesOrderDetailPage from "@/components/sales/SalesOrderDetailPage";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Sales Order Details"),
  description: `Manage sales order execution, deliveries, and invoicing with ${BRAND.name}.`,
};

export default function SalesOrderViewPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <SalesOrderDetailPage id={params?.id} />
    </Suspense>
  );
}
