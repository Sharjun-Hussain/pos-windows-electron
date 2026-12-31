import { Suspense } from "react";
import ChangePlanPage from "@/components/subscription/ChangePlanPage";
import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Change plan"),
  description: "Choose a plan and add-ons.",
};

export default function Page() {
  return (
    <Suspense>
      <ChangePlanPage />
    </Suspense>
  );
}
