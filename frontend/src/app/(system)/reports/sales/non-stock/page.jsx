
import { BRAND, pageTitle } from "@/config/brand";
import NonStockSalesPage from "@/components/reports/sales/non-stock/NonStockSales";
import React from "react";

const page = () => {
  return <NonStockSalesPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Non-Stock Sales"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
