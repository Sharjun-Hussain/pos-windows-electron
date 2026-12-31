import { Suspense } from "react";
import AdminSystem from "@/components/admin/AdminSystem";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("System") };

export default function AdminSystemPage() {
  return (
    <Suspense fallback={null}>
      <AdminSystem />
    </Suspense>
  );
}
