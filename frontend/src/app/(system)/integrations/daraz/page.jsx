import { pageTitle } from "@/config/brand";
import { DarazManagement } from "@/components/daraz/DarazManagement";
import React from "react";

export const metadata = {
  title: pageTitle("Daraz Module"),
  description: "Manage your integrated Daraz e-commerce sales seamlessly.",
};

export default function DarazPage() {
  return <DarazManagement />;
}
