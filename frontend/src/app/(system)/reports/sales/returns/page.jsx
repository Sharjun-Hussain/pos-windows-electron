
import { pageTitle } from "@/config/brand";
import SalesReturnReport from "@/components/reports/sales/returns/SalesReturnReport";
import React from "react";

const page = () => {
  return <SalesReturnReport />;
};

export default page;

export const metadata = {
  title: pageTitle("Sales Return Analysis"),
  description: "Advanced analytical report for sales returns",
};
