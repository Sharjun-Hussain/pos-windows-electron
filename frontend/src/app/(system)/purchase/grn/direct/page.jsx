import { pageTitle } from "@/config/brand";
import DirectGRNPage from "@/components/purchase/grn/DirectGrnMainPage";
import React from "react";

const page = () => {
  return <DirectGRNPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Direct GRN"),
  description: "Create a Direct Goods Received Note",
};
