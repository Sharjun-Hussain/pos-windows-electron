
import { BRAND, pageTitle } from "@/config/brand";
import SalesBySupplierPage from "@/components/reports/sales/supplier/SalesBySupplierReport";
import React from "react";

const page = () => {
  return <SalesBySupplierPage />;
};  

export default page;

export const metadata = {
  title: pageTitle("Sales by Supplier"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
