// import OrganizationsPage from "@/components/organizations/organizations-management";
import { BRAND, pageTitle } from "@/config/brand";
import OrganizationPage from "@/components/organizations/organization-management";
import React from "react";

const page = () => {
  return <OrganizationPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Organizations"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
