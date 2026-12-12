import { pageTitle } from "@/config/brand";
import ProductionSummaryReport from "@/components/reports/manufacturing/ProductionSummaryReport";
import React from "react";

const page = () => {
  return <ProductionSummaryReport />;
};

export default page;

export const metadata = {
  title: pageTitle("Production Summary Report"),
  description: "Detailed overview of manufacturing batches and yields.",
};
