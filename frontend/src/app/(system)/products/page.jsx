import { BRAND, pageTitle } from "@/config/brand";
import ProductsPage from "@/components/products/product-management";
import React from "react";

const page = () => {
  return <ProductsPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Products Inventory"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
