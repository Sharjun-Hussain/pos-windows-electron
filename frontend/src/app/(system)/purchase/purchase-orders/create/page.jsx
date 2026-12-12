import { BRAND, pageTitle } from "@/config/brand";
import CreatePurchaseOrder from "@/components/purchase/Purchase-orders/create/purchase-order-form";

export default function AddPurchaseOrderPage() {
  return (
    <div>
      <CreatePurchaseOrder />
    </div>
  );
}

export const metadata = {
  title: pageTitle("Create New Purchase Order"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
