import { BRAND, pageTitle } from "@/config/brand";
import GRNPage from "@/components/purchase/grn/GrnMainPage";
import React from "react";

const page = () => {
  return <GRNPage />;
};

export default page;

export const metadata = {
  title: pageTitle("GRN Create"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
