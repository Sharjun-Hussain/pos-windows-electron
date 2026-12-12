import { BRAND, pageTitle } from "@/config/brand";
import { SettingsPage } from "@/components/settings/settings-page";
import React from "react";

const page = () => {
  return <SettingsPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Settings"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
