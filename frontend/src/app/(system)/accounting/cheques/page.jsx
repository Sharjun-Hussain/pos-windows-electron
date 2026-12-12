import { pageTitle } from "@/config/brand";
import ChequeManagement from "@/components/cheques/cheque-management";

export const metadata = {
  title: pageTitle("Cheque Management"),
  description: "Track and manage receivable and payable cheques",
};

export default function Page() {
  return <ChequeManagement />;
}

