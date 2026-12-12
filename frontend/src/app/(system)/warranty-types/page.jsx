import { pageTitle } from "@/config/brand";
import WarrantyTypesPage from "@/components/serials/WarrantyTypesPage";

export const metadata = {
  title: pageTitle("Warranty Types"),
};

export default function Page() {
  return <WarrantyTypesPage />;
}
