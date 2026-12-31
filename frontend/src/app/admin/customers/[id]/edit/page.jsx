"use client";

import { useParams } from "react-router-dom";
import CustomerEdit from "@/components/admin/customers/CustomerEdit";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { PERMISSIONS } from "@/lib/permissions";

export default function EditCustomerPage() {
  const { id } = useParams();
  return (
    <ProtectedRoute permission={PERMISSIONS.ORG_UPDATE}>
      <CustomerEdit id={id} />
    </ProtectedRoute>
  );
}
