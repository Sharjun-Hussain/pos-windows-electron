import { Suspense } from "react";
import ProfilePage from "@/components/profile/ProfilePage";
import { pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("My Profile"),
  description: "Your details, security, login history and preferences.",
};

export default function Page() {
  // The open tab is read from the address.
  return (
    <Suspense>
      <ProfilePage />
    </Suspense>
  );
}
