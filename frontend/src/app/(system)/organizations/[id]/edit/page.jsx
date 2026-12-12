"use client";
import { pageTitle } from "@/config/brand";

import { Loader2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AccessDenied } from "@/components/general/access-denied";
import { OrganizationForm } from "@/components/organizations/new/organization-form";
import { PERMISSIONS } from "@/lib/permissions";
import { useBreadcrumbStore } from "@/store/useBreadcrumbStore";

export default function EditOrganizationPage() {
  const router = useRouter();
  const params = useParams();
  const { data: session, status } = useSession();
  const accessToken = session?.accessToken;
  const organizationId = params.id;
  const { setBreadcrumb } = useBreadcrumbStore();

  const [organizationData, setOrganizationData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(
        `/login?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    const fetchOrganization = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations/${organizationId}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        if (!res.ok)
          throw new Error((await res.json()).message || "Failed to fetch");
        const data = await res.json();
        if (data.status === "success") {
          setOrganizationData(data.data);
          const label = data.data.name || `Organization #${data.data.id}`;
          setBreadcrumb("edit", label);
          document.title = pageTitle(`Edit ${label}`);
        } else {
          throw new Error(data.message || "Failed to fetch");
        }
      } catch (err) {
        setError(err.message);
        toast.error(err.message || "Failed to load organization data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrganization();
  }, [status, accessToken, organizationId, setBreadcrumb]);

  if (isLoading || status === "loading") {
    return (
      <div className="flex items-center justify-center h-[60vh] gap-3 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm font-medium">
          Loading organization details...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <AccessDenied
        errorMessage={error}
        onRetry={() => window.location.reload()}
      />
    );
  }

  return (
    <ProtectedRoute permission={PERMISSIONS.ORG_UPDATE}>
      <div className="flex-1 w-full animate-page-enter">
        {organizationData && (
          <OrganizationForm initialData={organizationData} />
        )}
      </div>
    </ProtectedRoute>
  );
}
