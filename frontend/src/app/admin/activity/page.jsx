import AuditLogsPage from "@/app/(system)/audit-logs/page";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Activity") };

export default function AdminActivityPage() {
  return (
    <div className="min-h-full bg-transparent">
      <AuditLogsPage />
    </div>
  );
}
