import AdminShell from "@/components/admin/AdminShell";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Admin") };

// Lives outside the (system) group on purpose: its own menu, no POS or stock.
export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
