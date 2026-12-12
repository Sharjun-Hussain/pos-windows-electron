import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Manual Journal Entry"),
  description: 'Record multi-line financial adjustments, owner investments, and manual transactions with balanced debit and credit entries.',
};

export default function JournalLayout({ children }) {
  return children;
}
