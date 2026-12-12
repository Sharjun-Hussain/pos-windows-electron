import { BRAND, pageTitle } from "@/config/brand";
import ProductVariantsPage from "@/components/variants/product-variant-management";
import React from "react";

const page = () => {
  return <ProductVariantsPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Products Variants"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
