import { Suspense } from "react";
import DeliveryNoteDetailPage from "@/components/sales/DeliveryNoteDetailPage";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Delivery Note & Dispatch Details"),
  description: `Manage goods dispatch, warehouse inventory deduction, and delivery slips with ${BRAND.name}.`,
};

export default function DeliveryNoteViewPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="p-8 space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <DeliveryNoteDetailPage id={params?.id} />
    </Suspense>
  );
}
