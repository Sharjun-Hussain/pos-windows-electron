import AdminTeam from "@/components/admin/AdminTeam";
import { pageTitle } from "@/config/brand";

export const metadata = { title: pageTitle("Team") };

export default function AdminTeamPage() {
  return <AdminTeam />;
}
