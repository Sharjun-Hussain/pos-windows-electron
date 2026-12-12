import { pageTitle } from "@/config/brand";
import { TextLkManagement } from "@/components/crm/TextLkManagement";

export const metadata = {
  title: pageTitle("Text.lk SMS Manager"),
  description: "Manage your Sri Lankan SMS operations, notifications, and customer communication across all workspaces.",
};

export default function AppsTextLkPage() {
  return <TextLkManagement />;
}

