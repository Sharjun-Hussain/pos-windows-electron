import { BRAND, pageTitle } from "@/config/brand";
import ContainerPage from "@/components/containers/container-management";
import React from "react";

const page = () => {
  return <ContainerPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Containers"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
