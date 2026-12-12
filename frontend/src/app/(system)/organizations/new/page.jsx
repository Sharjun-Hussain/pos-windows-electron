import { BRAND, pageTitle } from "@/config/brand";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { OrganizationForm } from "@/components/organizations/new/organization-form";
import { PERMISSIONS } from "@/lib/permissions";

export default function AddOrganizationPage() {
  return (
    <ProtectedRoute permission={PERMISSIONS.ORG_CREATE}>
      <div className="flex-1 w-full animate-page-enter">
        <OrganizationForm />
      </div>
    </ProtectedRoute>
  );
}

export const metadata = {
  title: pageTitle("Add New Organization"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
