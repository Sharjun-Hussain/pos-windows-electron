import { BRAND, pageTitle } from "@/config/brand";
import UnitsPage from "@/components/units/units-management";
import React from "react";

const page = () => {
  return <UnitsPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Units"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
