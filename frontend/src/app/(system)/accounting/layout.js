import { pageTitle } from "@/config/brand";
import AccountingClientLayout from "@/components/accounting/layout/AccountingClientLayout";

export const metadata = {
  title: pageTitle("Finance & Accounting"),
  description:
    "Manage your financial workstation accounts, monitor balances, and track transaction history in one centralized ledger.",
};

export default function AccountingLayout({ children }) {
  return <AccountingClientLayout>{children}</AccountingClientLayout>;
}
