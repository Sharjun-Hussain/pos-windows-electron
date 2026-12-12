import { pageTitle } from "@/config/brand";
import ReturnList from "@/components/purchase/returns/ReturnList";
import React from "react";

const Page = () => {
    return <ReturnList />;
};

export default Page;

export const metadata = {
    title: pageTitle("Purchase Returns"),
    description: "Manage purchase returns",
};
