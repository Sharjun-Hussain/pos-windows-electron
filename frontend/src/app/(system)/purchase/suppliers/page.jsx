import { BRAND, pageTitle } from "@/config/brand";
import SupplierPage from "@/components/purchase/suppliers/supplier-management";
import React from "react";

const page = () => {
  return <SupplierPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Suppliers"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
