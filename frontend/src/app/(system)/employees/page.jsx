import { BRAND, pageTitle } from "@/config/brand";
import EmployeesPage from "@/components/employees/employee-management";
import React from "react";

const page = () => {
  return <EmployeesPage />;
};

export default page;

export const metadata = {
  title: pageTitle("Employees"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};
