import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Tax Liability"),
  description: `Developed By : ${BRAND.companyLegalName}.`,
};

export default function Layout({ children }) {
  return children;
}
