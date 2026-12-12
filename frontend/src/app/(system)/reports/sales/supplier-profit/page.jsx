
import { BRAND, pageTitle } from "@/config/brand";
import SupplierProfitPage from "@/components/reports/sales/supplier-profit/SupplierProfit";
import React from "react";

const page = () => {
  return <SupplierProfitPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Supplier Profit Analysis"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
