import { pageTitle } from "@/config/brand";
import GRNDetailPage from "@/components/purchase/grn/GRNDetailPage";

export const metadata = {
  title: pageTitle("GRN Receipt"),
  description: "Detailed Good Received Note view",
};

export default function Page() {
  return <GRNDetailPage />;
}
