import { pageTitle } from "@/config/brand";
import CreateReturn from "@/components/purchase/returns/CreateReturn";
import React from "react";

const Page = () => {
    return <CreateReturn />;
};

export default Page;

export const metadata = {
    title: pageTitle("Create Return"),
    description: "Create a new purchase return",
};
