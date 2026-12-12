import { pageTitle } from "@/config/brand";
import ExpenseManagement from "@/components/expenses/expense-management";

export const metadata = {
  title: pageTitle("Expenses"),
  description: "Manage business expenses",
};

export default function Page() {
  return <ExpenseManagement />;
}

