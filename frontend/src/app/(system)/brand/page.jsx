import { BRAND, pageTitle } from "@/config/brand";
import BrandPage from "@/components/brand/brand-management";
import React from "react";

const page = () => {
  return <BrandPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Brand Management"),
  description: `Track and organize your manufacturers and label brands within the ${BRAND.name} centralized catalog.`,
};
