import CustomerCreate from "@/components/admin/customers/CustomerCreate";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { pageTitle } from "@/config/brand";
import { PERMISSIONS } from "@/lib/permissions";

export const metadata = { title: pageTitle("New customer") };

export default function NewCustomerPage() {
  return (
    <ProtectedRoute permission={PERMISSIONS.ORG_CREATE}>
      <CustomerCreate />
    </ProtectedRoute>
  );
}
