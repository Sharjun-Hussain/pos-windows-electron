import { pageTitle } from "@/config/brand";
import { PostOfficeManagement } from "@/components/post-office/PostOfficeManagement";
import React from "react";

export const metadata = {
  title: pageTitle("PostOffice Module"),
  description: "Manage your integrated PostOffice e-commerce sales seamlessly.",
};

export default function PostOfficePageModule() {
  return <PostOfficeManagement />;
}
