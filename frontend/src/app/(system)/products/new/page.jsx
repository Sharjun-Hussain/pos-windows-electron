import { BRAND, pageTitle } from "@/config/brand";
import { UnifiedProductForm } from "@/components/products/new/unified-product-form";

export default function AddProductPage() {
  return (
    <div className="animate-page-enter">
      <UnifiedProductForm />
    </div>
  );
}

export const metadata = {
  title: pageTitle("Add New Product"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
