import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("System Audit Logs"),
  description: "Monitor and analyze system-wide activity with detailed forensic audit logs. Track operator actions, security events, and data changes across your organization's POS infrastructure.",
};

export default function AuditLogsLayout({ children }) {
  return <>{children}</>;
}
