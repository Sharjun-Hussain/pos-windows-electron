import { Suspense } from "react";
import AdminPlans from "@/components/admin/plans/AdminPlans";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Plans") };

export default function AdminPlansPage() {
  return (
    <Suspense>
      <AdminPlans />
    </Suspense>
  );
}
