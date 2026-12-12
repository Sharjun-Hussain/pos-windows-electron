import { pageTitle } from "@/config/brand";
import RecordCheque from "@/components/cheques/record-cheque";

export const metadata = {
  title: pageTitle("Record New Cheque"),
  description: "Record a new receivable or payable cheque",
};

export default function Page() {
  return <RecordCheque />;
}

