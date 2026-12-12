import { pageTitle } from "@/config/brand";
import RawMaterialUsageReport from "@/components/reports/manufacturing/RawMaterialUsageReport";
import React from "react";

const page = () => {
  return <RawMaterialUsageReport />;
};

export default page;

export const metadata = {
  title: pageTitle("Raw Material Usage Report"),
  description: "Analysis of raw material consumption and costs in production.",
};
