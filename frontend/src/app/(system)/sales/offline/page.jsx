import { pageTitle } from "@/config/brand";
import OfflineSyncMonitor from "@/components/sales/OfflineSyncMonitor";
import React from "react";

const page = () => {
  return <OfflineSyncMonitor />;
};

export default page;

export const metadata = {
  title: pageTitle("Offline Sync Monitor"),
  description: "Real-time monitor for offline sales synchronization and local database status.",
};
