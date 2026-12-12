import { BRAND, pageTitle } from "@/config/brand";
import SerialManagement from "@/components/serials/SerialManagement";

export const metadata = {
  title: pageTitle("Serial / IMEI Units"),
  description: `Track every physical unit by its IMEI or serial number — stock, sales, transfers and warranty status across all ${BRAND.name} branches.`,
};

export default function SerialsPage() {
  return (
    <div className="">
      <SerialManagement />
    </div>
  );
}
