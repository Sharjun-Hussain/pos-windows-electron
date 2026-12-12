import { BRAND, pageTitle } from "@/config/brand";
import SalesOrdersList from "@/components/sales/SalesOrdersList";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: pageTitle("Sales Orders & Fulfillment"),
  description: `Manage B2B sales orders, track delivery and billing status with ${BRAND.name}.`,
};

export default function SalesOrdersPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>}>
      <SalesOrdersList />
    </Suspense>
  );
}
