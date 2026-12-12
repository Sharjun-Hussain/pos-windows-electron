
import { BRAND, pageTitle } from "@/config/brand";
import StockTransferReportPage from "@/components/reports/stocks/transfer/StockTransferReport";
import React from "react";

const page = () => {
  return <StockTransferReportPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Stock Transfers"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
