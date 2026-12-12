import { pageTitle } from "@/config/brand";
import SubCategoryPage from "@/components/sub-category/sub-category-management";
import React from "react";

const page = () => {
  return <SubCategoryPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Sub-Category Management"),
  description: "Manage granular product sub-categories to maintain a perfectly organized and searchable inventory catalog.",
};
