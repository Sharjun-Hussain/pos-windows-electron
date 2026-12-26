"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { BRAND } from "@/config/brand";

const SUFFIX = BRAND.name;

const EXACT_TITLES = new Map([
  ["/crm", "Dashboard"],
  ["/crm/activities", "Activities"],
  ["/crm/assignment", "Lead Assignment"],
  ["/crm/automations", "Automations"],
  ["/crm/campaigns", "Campaigns"],
  ["/crm/contacts", "Contacts"],
  ["/crm/contacts/merge", "Merge Contacts"],
  ["/crm/contacts/organizations", "Organizations"],
  ["/crm/contacts/people", "People"],
  ["/crm/contacts/timeline", "Contact Timeline"],
  ["/crm/dashboards/leads", "Leads Dashboard"],
  ["/crm/dashboards/overview", "Overview Dashboard"],
  ["/crm/dashboards/tasks", "Tasks Dashboard"],
  ["/crm/deals", "Deals"],
  ["/crm/documents", "Documents"],
  ["/crm/export", "Export Data"],
  ["/crm/import", "Import Data"],
  ["/crm/inbox", "Inbox"],
  ["/crm/insights", "Insights"],
  ["/crm/leads", "Leads"],
  ["/crm/leads/chatbot", "Chatbot"],
  ["/crm/leads/inbox", "Lead Inbox"],
  ["/crm/leads/linkedin", "LinkedIn"],
  ["/crm/leads/live-chat", "Live Chat"],
  ["/crm/leads/prospector", "Prospector"],
  ["/crm/leads/web-forms", "Web Forms"],
  ["/crm/leads/web-visitors", "Website Visitors"],
  ["/crm/marketplace", "Marketplace"],
  ["/crm/products", "Products"],
  ["/crm/projects", "Projects"],
  ["/crm/projects/archive", "Archived Projects"],
  ["/crm/projects/tasks", "Project Tasks"],
  ["/crm/projects/templates", "Project Templates"],
  ["/crm/projects/templates/new", "New Project Template"],
  ["/crm/pulse", "Pulse"],
  ["/crm/restore", "Recycle Bin"],
  ["/crm/sequences", "Sequences"],
  ["/crm/settings", "Settings"],
  ["/crm/settings/calendar-sync", "Calendar Sync"],
  ["/crm/setup-guide", "Setup Guide"],
  ["/crm/tickets", "Tickets"],
  ["/crm/welcome", "Welcome"],
  ["/crm/whatsapp", "WhatsApp"],
  ["/crm/whatsapp/settings", "WhatsApp Settings"],
]);

const SETTING_TAB_TITLES = {
  deal: "Deal settings",
  contact: "Person and organization settings",
  activity: "Activity settings",
  calendar: "Calendar sync",
  product: "Product settings",
  email: "Email sync",
  marketing: "Marketing & automation",
  data: "Data management",
  permissions: "Groups and permissions",
  preferences: "Personal preferences",
  integration: "Integrations & API",
  billing: "Billing & plans",
  security: "Security",
};

const titleFor = (pathname) => {
  const clean =
    pathname.endsWith("/") && pathname !== "/"
      ? pathname.slice(0, -1)
      : pathname;
  if (EXACT_TITLES.has(clean)) return EXACT_TITLES.get(clean);
  if (clean.startsWith("/crm/deals/")) return "Deal Details";
  if (clean.startsWith("/crm/tickets/")) return "Ticket Details";
  if (clean.startsWith("/crm/projects/templates/"))
    return "Project Template Details";
  return "CRM";
};

/**
 * Sets the browser tab title for every CRM page from the current route
 * (plus the active settings tab). Rendered once inside CrmClientLayout so
 * individual client pages don't each need their own title logic.
 */
export default function CrmPageTitle() {
  const pathname = usePathname();

  useEffect(() => {
    const apply = () => {
      let title = titleFor(pathname || "/crm");
      if ((pathname || "").startsWith("/crm/settings")) {
        try {
          const params = new URLSearchParams(window.location.search);
          const tab = params.get("tab") || params.get("section");
          if (tab && SETTING_TAB_TITLES[tab]) title = SETTING_TAB_TITLES[tab];
        } catch {
          /* keep route title */
        }
      }
      document.title = `${title} | ${SUFFIX}`;
    };
    apply();
    // Back/forward navigation and in-page settings tab switches (?tab=)
    // don't always re-run this effect, so re-apply on demand.
    window.addEventListener("popstate", apply);
    window.addEventListener("crm:tabchange", apply);
    return () => {
      window.removeEventListener("popstate", apply);
      window.removeEventListener("crm:tabchange", apply);
    };
  }, [pathname]);

  return null;
}
