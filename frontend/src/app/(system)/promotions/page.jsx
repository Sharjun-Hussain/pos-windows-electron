import PromotionManagementPage from "@/components/promotions/promotion-management";
import { BRAND, pageTitle } from "@/config/brand";

export default function PromotionsPage() {
  return <PromotionManagementPage />;
}

export const metadata = {
  title: pageTitle("Promotions & Offers"),
  description: `Create percentage or fixed discounts, multi-buy packs, buy-X-get-Y offers, bundles, coupons and happy-hour promotions for POS and invoices within ${BRAND.name}.`,
};
