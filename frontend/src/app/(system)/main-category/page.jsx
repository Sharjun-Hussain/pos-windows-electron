import { BRAND, pageTitle } from "@/config/brand";
import MainCategoryPage from "@/components/main-category/main-category-management";
import React from "react";

const page = () => {
  return <MainCategoryPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Category Management"),
  description: `Organize and manage your product categories efficiently with the ${BRAND.name} high-performance catalog system.`,
};
