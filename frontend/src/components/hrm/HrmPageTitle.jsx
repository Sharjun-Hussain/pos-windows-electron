import { pageTitle } from "@/config/brand";
import { useEffect } from "react";

export default function HrmPageTitle() {
  useEffect(() => {
    document.title = pageTitle("HR - People Operations");
  }, []);
  return null;
}
