import { Suspense } from "react";
import AdminCustomers from "@/components/admin/AdminCustomers";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Customers") };

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={null}>
      <AdminCustomers />
    </Suspense>
  );
}
