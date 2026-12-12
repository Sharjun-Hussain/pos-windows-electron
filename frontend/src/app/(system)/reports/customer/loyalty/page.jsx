import { pageTitle } from "@/config/brand";
import LoyaltyReport from "@/components/reports/loyalty/LoyaltyReport";
import React from "react";

const page = () => {
  return <LoyaltyReport />;
};

export default page;

export const metadata = {
  title: pageTitle("Loyalty Report"),
  description: "Customer loyalty points and redemption audit report.",
};
