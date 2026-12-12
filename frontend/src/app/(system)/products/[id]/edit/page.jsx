"use client";
import { pageTitle } from "@/config/brand";

// React & Next.js
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

// Third-party
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { LoaderIcon } from "lucide-react";
import { UnifiedProductForm } from "@/components/products/new/unified-product-form";
import { ProductFormSkeleton } from "@/components/products/new/product-form-skeleton";
import { useBreadcrumbStore } from "@/store/useBreadcrumbStore";

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const { data: session, status } = useSession();
  const accessToken = session?.accessToken;
  const productId = params.id;
  const { setBreadcrumb } = useBreadcrumbStore();

  const [productData, setProductData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Effect for handling authentication status
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
    }
  }, [status, router]);

  // Effect for fetching Product data
  useEffect(() => {
    // Only fetch data if authenticated and we have a token
    if (status === "authenticated" && accessToken) {
      const fetchProductData = async () => {
        setIsLoading(true);
        setError(null);

        const productApiUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL}/products/${productId}`;

        try {
          const response = await fetch(productApiUrl, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || "Failed to fetch data");
          }

          const data = await response.json();
          if (data.status === "success") {
            setProductData(data.data);
            // Set Breadcrumb Label
            const label = data.data.name || `Product #${data.data.id}`;
            setBreadcrumb(productId, label);
            // Set Document Title
            document.title = pageTitle(`Edit ${label}`);
          } else {
            throw new Error(data.message || "Failed to fetch");
          }
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err.message : "An unknown error occurred";
          setError(errorMessage);
          toast.error(errorMessage || "Failed to load product data.");
          console.error(err);
        } finally {
          setIsLoading(false);
        }
      };

      fetchProductData();
    }
  }, [status, accessToken, productId, setBreadcrumb]); // 'router' was removed, as it's not used in this effect

  // Wait for both session authentication and data fetching
  if (isLoading || status === "loading") {
    return <ProductFormSkeleton />;
  }

  if (error) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center p-4">
        <div className="max-w-md w-full animate-in fade-in zoom-in duration-300">
          <div className="bg-background border border-border shadow-2xl rounded-3xl overflow-hidden text-center p-8">
            <div className="w-20 h-20 bg-red-50 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-100 dark:border-red-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Product Not Found</h2>
            <p className="text-muted-foreground text-sm mb-2 leading-relaxed">
              We couldn't load the requested product data. It may have been deleted or there is a network issue.
            </p>
            <div className="inline-block bg-muted/50 text-xs font-mono px-3 py-1.5 rounded-lg text-muted-foreground mb-8">
              Error: {error}
            </div>
            
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
              <button 
                onClick={() => router.push('/products')}
                className="w-full sm:flex-1 h-11 inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-bold border border-border bg-background hover:bg-muted/30 transition-colors gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
                Back to Inventory
              </button>
              <button 
                onClick={() => window.location.reload()}
                className="w-full sm:flex-1 h-11 inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all active:scale-95 shadow-md shadow-primary/20 gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-page-enter">
      {productData && <UnifiedProductForm initialData={productData} />}
    </div>
  );
}
