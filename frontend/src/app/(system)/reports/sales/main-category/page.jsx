
import { BRAND, pageTitle } from "@/config/brand";
import CategorySalesReportPage from "@/components/reports/sales/categories/CategorySalesReport";
import React from "react";

const page = () => {
  return <CategorySalesReportPage type="main" />;
};

export default page;

export const metadata = {
  title: pageTitle("Main Category Sales"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
