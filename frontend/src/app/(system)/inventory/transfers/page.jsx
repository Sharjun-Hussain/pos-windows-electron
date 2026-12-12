import { BRAND, pageTitle } from "@/config/brand";
import StockTransferList from "@/components/inventory/StockTransferList";

export const metadata = {
  title: pageTitle("Inventory Transfers"),
  description: `Track and manage movement of inventory between business locations with the ${BRAND.name} centralized transfer module.`,
};

export default function TransfersPage() {
  return (
    <div className="">
      <StockTransferList />
    </div>
  );
}
