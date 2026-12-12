import { redirect } from "next/navigation";

export default function AddProductVariantRedirect() {
  redirect("/products/new");
}
