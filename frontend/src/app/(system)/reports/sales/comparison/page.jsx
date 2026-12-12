import SalesComparisonReport from "@/components/reports/sales/SalesComparisonReport";

export const metadata = {
  title: "A/B Sales Comparison Report | LedgerLK",
  description: "Period-over-Period Variance Analysis and Growth Vectors.",
};

export default function SalesComparisonPage() {
  return <SalesComparisonReport />;
}
