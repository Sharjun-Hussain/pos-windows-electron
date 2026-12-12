import { BRAND, pageTitle } from "@/config/brand";
import StockManagement from "@/components/inventory/StockManagement";

export const metadata = {
  title: pageTitle("Inventory Management"),
  description: `Monitor and manage real-time inventory levels across all branches with the ${BRAND.name} centralized stock tracking module.`,
};

export default function StockPage() {
  return (
    <div className="">
      <StockManagement />
    </div>
  );
}
