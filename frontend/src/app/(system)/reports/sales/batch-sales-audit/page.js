import { pageTitle } from "@/config/brand";
import BatchWiseSalesReport from "@/components/reports/sales/BatchWiseSalesReport";

export const metadata = {
  title: pageTitle("Batch-wise Sales Audit"),
  description: "Detailed daily analysis of sales by products, categories, and batches.",
};

export default function BatchAuditPage() {
  return <BatchWiseSalesReport />;
}
