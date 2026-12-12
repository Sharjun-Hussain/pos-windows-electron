
import { BRAND, pageTitle } from "@/config/brand";
import CapitalBalancePage from "@/components/reports/finance/capital/CapitalBalance";
import React from "react";

const page = () => {
  return <CapitalBalancePage />;
};

export default page;

export const metadata = {
  title: pageTitle("Capital Balance"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
