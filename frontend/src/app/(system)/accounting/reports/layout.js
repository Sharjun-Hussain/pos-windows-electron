import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Accounting Reports"),
  description: 'Generate and analyze comprehensive financial reports, including balance sheets, P&L statements, and trial balances.',
};

export default function AccountingReportsLayout({ children }) {
  return children;
}
