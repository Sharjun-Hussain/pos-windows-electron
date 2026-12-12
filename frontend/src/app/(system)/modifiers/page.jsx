import { BRAND, pageTitle } from "@/config/brand";
import ModifierManagementPage from "@/components/products/modifier-management";

export default function ModifiersPage() {
  return <ModifierManagementPage />;
}

export const metadata = {
  title: pageTitle("Modifiers & Add-ons"),
  description: `Configure customizable product modifiers, choice groups, and paid add-ons with dynamic pricing for restaurant and POS ordering within ${BRAND.name}.`,
};
