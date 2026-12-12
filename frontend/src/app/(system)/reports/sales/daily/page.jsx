
import { BRAND, pageTitle } from "@/config/brand";
import DailySalesSummaryPage from "@/components/reports/sales/daily/DailySalesReport";
import React from "react";

const page = () => {
  return <DailySalesSummaryPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Daily Sales Report"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
