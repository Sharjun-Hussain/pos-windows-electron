
import { BRAND, pageTitle } from "@/config/brand";
import SoldItemCountPage from "@/components/reports/sales/item-count/SoldItemCount";
import React from "react";

const page = () => {
  return <SoldItemCountPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Sales by Item Count"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
