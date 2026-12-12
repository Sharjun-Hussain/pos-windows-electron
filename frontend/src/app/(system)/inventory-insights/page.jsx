
import { pageTitle } from "@/config/brand";
import InventoryInsightsDashboard from "@/components/inventory/InventoryInsightsDashboard";
import React from "react";

const page = () => {
  return <InventoryInsightsDashboard />;
};

export default page;

export const metadata = {
  title: pageTitle("Inventory Insights"),
  description: "Real-time product status and stock alerts dashboard.",
};
