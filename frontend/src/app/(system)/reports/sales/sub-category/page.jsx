
import { BRAND, pageTitle } from "@/config/brand";
import CategorySalesReportPage from "@/components/reports/sales/categories/CategorySalesReport";
import React from "react";

const page = () => {
  return <CategorySalesReportPage type="sub" />;
};

export default page;

export const metadata = {
  title: pageTitle("Sub-Category Sales Report"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
