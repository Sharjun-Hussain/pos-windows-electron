import { pageTitle } from "@/config/brand";
import GRNReportPage from "@/components/purchase/grn/GRNReportPage";

export const metadata = {
  title: pageTitle("GRN History"),
  description: "View and analyze Good Received Notes",
};

export default function Page() {
  return <GRNReportPage />;
}
