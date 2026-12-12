import { BRAND, pageTitle } from "@/config/brand";
import PurchaseOrderPage from "@/components/purchase/Purchase-orders/purchase-orders-management";
import React from "react";

const page = () => {
  return <PurchaseOrderPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Purchase Orders"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
