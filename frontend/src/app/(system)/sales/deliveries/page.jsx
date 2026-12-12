import { BRAND, pageTitle } from "@/config/brand";
import DeliveryNotesList from "@/components/sales/DeliveryNotesList";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: pageTitle("Delivery Notes & Stock Dispatch"),
  description: `Manage delivery notes, dispatch physical inventory from branches, and track fulfillment with ${BRAND.name}.`,
};

export default function DeliveryNotesPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-96 w-full" /></div>}>
      <DeliveryNotesList />
    </Suspense>
  );
}
