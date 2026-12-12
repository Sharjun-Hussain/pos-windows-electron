import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Supplier Ledgers"),
  description: 'Manage accounts payable, track supplier credit trends, and record settlements within your financial workstation.',
};

export default function SupplierLedgersLayout({ children }) {
  return children;
}
