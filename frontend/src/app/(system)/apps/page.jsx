import AppMarketplace from "@/components/apps/AppMarketplace";
import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Apps"),
  description:
    "Discover business apps and connected services for your workspace.",
};

export default function AppsPage() {
  return <AppMarketplace />;
}
