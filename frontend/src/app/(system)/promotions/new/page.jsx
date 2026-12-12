import PromotionForm from "@/components/promotions/promotion-form";
import { BRAND, pageTitle } from "@/config/brand";

export default function NewPromotionPage() {
  return <PromotionForm />;
}

export const metadata = {
  title: pageTitle("New Promotion"),
  description: `Create a new discount, combo, coupon or scheduled offer within ${BRAND.name}.`,
};
