import { BRAND, pageTitle } from "@/config/brand";
import MeasurementUnitPage from "@/components/unit-measurement/unit-measurement-management";
import React from "react";

const page = () => {
  return <MeasurementUnitPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Unit Measurement"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
