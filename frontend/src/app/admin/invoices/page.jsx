import { Suspense } from "react";
import AdminInvoices from "@/components/admin/AdminInvoices";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Invoices") };

export default function AdminInvoicesPage() {
  return (
    <Suspense fallback={null}>
      <AdminInvoices />
    </Suspense>
  );
}
