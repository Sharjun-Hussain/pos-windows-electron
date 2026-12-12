"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ProductFormSkeleton } from "@/app/skeletons/products/product-form-skeleton";
import { toast } from "sonner";

export default function EditVariantRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const redirectToProduct = async () => {
      if (!params.id || !session?.accessToken) return;

      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/variants/${params.id}`,
          {
            headers: { Authorization: `Bearer ${session.accessToken}` },
          }
        );
        const result = await response.json();

        if (result.status === "success" && result.data?.product_id) {
          router.replace(`/products/${result.data.product_id}/edit`);
        } else {
          toast.error("Product variant not found");
          router.replace("/products");
        }
      } catch (error) {
        console.error("Fetch Error:", error);
        router.replace("/products");
      } finally {
        setLoading(false);
      }
    };

    redirectToProduct();
  }, [params.id, session, router]);

  return <ProductFormSkeleton />;
}
