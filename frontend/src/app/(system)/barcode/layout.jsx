import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Barcode Printing Center"),
  description: `High-velocity batch barcode label printing and management system for professional inventory control. Developed By: ${BRAND.companyLegalName}.`,
};

export default function BarcodeLayout({ children }) {
  return <>{children}</>;
}
