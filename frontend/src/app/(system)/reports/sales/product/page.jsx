
import { BRAND, pageTitle } from "@/config/brand";
import SalesByProductPage from "@/components/reports/sales/product/SalesByProductReport";
import React from "react";

const page = () => {
  return <SalesByProductPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Product Sales Analytics"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
