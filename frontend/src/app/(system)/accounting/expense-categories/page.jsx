import { pageTitle } from "@/config/brand";
import ExpenseCategoryManagement from "@/components/expense-categories/expense-category-management";

export const metadata = {
  title: pageTitle("Expense Categories"),
  description: "Manage expense categories",
};

export default function Page() {
  return <ExpenseCategoryManagement />;
}

