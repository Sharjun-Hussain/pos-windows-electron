import { pageTitle } from "@/config/brand";
import ProfilePage from "@/components/profile/ProfilePage";
import React from "react";

export const metadata = {
  title: pageTitle("My Profile"),
  description:
    "Update your name, phone number, photo, password, security and activity.",
};

const page = () => {
  return <ProfilePage />;
};

export default page;
