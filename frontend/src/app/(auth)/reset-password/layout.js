import { BRAND, pageTitle } from "@/config/brand";

export const metadata = {
  title: pageTitle("Reset Password"),
  description: `Create a new secure password for your ${BRAND.name} account. Secure your industrial terminal access today.`,
};

export default function ResetPasswordLayout({ children }) {
  return children;
}
