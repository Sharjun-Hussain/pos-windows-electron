import { pageTitle } from "@/config/brand";
import { AccountingSettingsPage } from "@/components/accounting/settings/AccountingSettingsPage";

export const metadata = {
  title: pageTitle("Accounting Settings"),
  description: "Configure fiscal year, lock dates, voucher rules, and default ledger mappings",
};

export default function Page() {
  return <AccountingSettingsPage />;
}

