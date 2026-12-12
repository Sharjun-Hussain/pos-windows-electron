import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Forgot Password"),
  description: `Recover your ${BRAND.name} account access. Request a secure reset link for your industrial terminal credentials.`,
};

export default function ForgotPasswordLayout({ children }) {
  return children;
}
