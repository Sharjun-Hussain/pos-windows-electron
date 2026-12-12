// Centralised customer-support contact targets.
// Override with env: NEXT_PUBLIC_SUPPORT_WHATSAPP="9477XXXXXXX" (digits only, with country code)
import { BRAND } from "@/config/brand";

export const SUPPORT_WHATSAPP_NUMBER = (
  process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "94785706441"
).replace(/\D/g, "");

export const SUPPORT_WHATSAPP_MESSAGE = encodeURIComponent(
  `Hi ${BRAND.name} Support, I need help with ERP.`,
);

export const SUPPORT_WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${SUPPORT_WHATSAPP_MESSAGE}`;

export const SUPPORT_EMAIL = BRAND.supportEmail;
export const SUPPORT_EMAIL_URL = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("ERP Support Request")}`;

export const HELP_CENTER_PATH = "/help";
export const SETUP_GUIDE_PATH = "/crm/setup-guide";
