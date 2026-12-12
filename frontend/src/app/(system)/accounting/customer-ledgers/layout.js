import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Customer Ledgers"),
  description: 'Track customer balances, credit history, and payment settlements in a high-density financial workstation.',
};

export default function CustomerLedgersLayout({ children }) {
  return children;
}
