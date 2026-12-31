"use client";
import { pageTitle } from "@/config/brand";

import {
  ArrowUpRight,
  BookOpenText,
  Boxes,
  Calculator,
  ChevronRight,
  LifeBuoy,
  Mail,
  MessagesSquare,
  Rocket,
  Search,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";
import {
  SETUP_GUIDE_PATH,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_URL,
  SUPPORT_WHATSAPP_URL,
} from "@/lib/support";
import { openSupportWidget } from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

const TOPICS = [
  {
    icon: Rocket,
    tint: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
    titleKey: "help_center.topic_start_title",
    descKey: "help_center.topic_start_desc",
    href: SETUP_GUIDE_PATH,
    fallbackTitle: "Getting started",
    fallbackDesc: "Setup checklists, videos & first steps",
  },
  {
    icon: ShoppingCart,
    tint: "text-sky-500 bg-sky-500/10 border-sky-500/20",
    titleKey: "help_center.topic_pos_title",
    descKey: "help_center.topic_pos_desc",
    href: "/pos",
    fallbackTitle: "Sales & POS",
    fallbackDesc: "Billing, holds, returns & receipts",
  },
  {
    icon: Boxes,
    tint: "text-violet-500 bg-violet-500/10 border-violet-500/20",
    titleKey: "help_center.topic_inv_title",
    descKey: "help_center.topic_inv_desc",
    href: "/inventory",
    fallbackTitle: "Inventory",
    fallbackDesc: "Stock, transfers & adjustments",
  },
  {
    icon: Calculator,
    tint: "text-amber-500 bg-amber-500/10 border-amber-500/20",
    titleKey: "help_center.topic_acc_title",
    descKey: "help_center.topic_acc_desc",
    href: "/accounting",
    fallbackTitle: "Accounting",
    fallbackDesc: "Journals, ledgers & reports",
  },
  {
    icon: Users,
    tint: "text-rose-500 bg-rose-500/10 border-rose-500/20",
    titleKey: "help_center.topic_crm_title",
    descKey: "help_center.topic_crm_desc",
    href: "/customers",
    fallbackTitle: "Customers & CRM",
    fallbackDesc: "Contacts, deals & follow-ups",
  },
  {
    icon: Settings,
    tint: "text-slate-500 bg-slate-500/10 border-slate-500/20",
    titleKey: "help_center.topic_set_title",
    descKey: "help_center.topic_set_desc",
    href: "/settings",
    fallbackTitle: "Settings & users",
    fallbackDesc: "Branches, roles & preferences",
  },
];

const FAQS = [
  {
    cat: "support",
    q: "How do I chat with support?",
    a: "Click “Chat with us” in the footer. It opens WhatsApp with a pre-filled message to Inzeedo support — fastest for urgent issues.",
    tags: "whatsapp chat contact urgent help",
  },
  {
    cat: "account",
    q: "How do I reset my password?",
    a: "Use “Forgot password” on the login screen. If you can't access your email, ask your organization admin to reset it from Users.",
    tags: "password login reset forgot account",
  },
  {
    cat: "account",
    q: "How do I switch branches?",
    a: "Your active branch is saved per device. Open any branch-scoped page (e.g. Inventory) and pick the branch from the selector — the footer always shows your current branch.",
    tags: "branch switch location store",
  },
  {
    cat: "account",
    q: "How do I add a new user or change permissions?",
    a: "Go to Users, invite the member, assign branches and pick a role. Sensitive actions like RBAC need an admin or the business owner.",
    tags: "user role permission invite admin rbac",
  },
  {
    cat: "pos",
    q: "Where are the setup tutorials?",
    a: "Open the Setup Guide for step-by-step tasks, videos and checklists covering CRM, sales and inventory basics.",
    tags: "tutorial guide setup video onboarding",
  },
  {
    cat: "pos",
    q: "How do I reprint or email a receipt?",
    a: "Find the sale in Sales history, open the invoice and use the print / share actions. A4 and thermal templates follow your Report Layout settings.",
    tags: "receipt reprint invoice pos email print",
  },
  {
    cat: "pos",
    q: "How do I process a sales return?",
    a: "Open the original invoice from Sales history and create a return against it — stock is added back to the sale's branch automatically.",
    tags: "return refund pos sales",
  },
  {
    cat: "inventory",
    q: "How do I move stock between branches?",
    a: "Create a Stock Transfer with origin and destination branches. The movement appears in the transfer list until it is received.",
    tags: "transfer stock branch move inventory",
  },
  {
    cat: "inventory",
    q: "Why is my stock quantity wrong?",
    a: "Check the batch sheet for that variant and branch — quantities are branch-specific. Look for unreceived transfers and recent adjustments before correcting with a stock adjustment.",
    tags: "stock quantity batch wrong inventory",
  },
  {
    cat: "support",
    q: "How do I report a bug?",
    a: "Send the page URL, steps to reproduce and screenshots to info@inzeedo.lk — or ping us on WhatsApp for anything urgent.",
    tags: "bug report error issue",
  },
  {
    cat: "support",
    q: "What should I include when asking for help?",
    a: "Your business name, branch, what you clicked, what you expected, and a screenshot. It cuts back-and-forth in half.",
    tags: "help support ticket info",
  },
  {
    cat: "account",
    q: "Where do I manage my subscription?",
    a: "Open the Subscription page from the sidebar to see your plan, limits and renewal details.",
    tags: "subscription plan billing renewal",
  },
];

const CATS = [
  { id: "all", labelKey: "help_center.filter_all", fallback: "All" },
  {
    id: "account",
    labelKey: "help_center.filter_account",
    fallback: "Account",
  },
  { id: "pos", labelKey: "help_center.filter_pos", fallback: "Sales & POS" },
  {
    id: "inventory",
    labelKey: "help_center.filter_inventory",
    fallback: "Inventory",
  },
  {
    id: "support",
    labelKey: "help_center.filter_support",
    fallback: "Support",
  },
];

const POPULAR = ["Reset password", "POS receipt", "Stock transfer", "WhatsApp"];

const SHORTCUTS = [
  { href: "/", label: "Dashboard", keys: "dashboard home overview kpi" },
  {
    href: "/pos",
    label: "Point of Sale",
    keys: "pos billing checkout sale counter retail",
  },
  {
    href: "/sales",
    label: "Sales history",
    keys: "sales invoices history receipts returns",
  },
  {
    href: "/products",
    label: "Products",
    keys: "products items variants stock price",
  },
  {
    href: "/inventory",
    label: "Inventory",
    keys: "inventory stock transfer branch batch adjustment",
  },
  {
    href: "/purchase",
    label: "Purchases",
    keys: "purchase orders grn suppliers buy",
  },
  {
    href: "/accounting",
    label: "Accounting",
    keys: "accounting journal ledger finance expense cheque",
  },
  {
    href: "/customers",
    label: "Customers",
    keys: "customers clients contacts crm",
  },
  {
    href: "/reports",
    label: "Reports",
    keys: "reports analytics profit sales report",
  },
  {
    href: "/users",
    label: "Users",
    keys: "users roles permissions staff members",
  },
  {
    href: "/branches",
    label: "Branches",
    keys: "branches stores locations outlets",
  },
  {
    href: "/settings",
    label: "Settings",
    keys: "settings preferences configuration general",
  },
];

export default function HelpCenterPage() {
  return (
    <Suspense>
      <HelpCenterContent />
    </Suspense>
  );
}

function HelpCenterContent() {
  const { t } = useTranslation();
  const { canOpen } = useAppSettings();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const searchRef = useRef(null);

  useEffect(() => {
    document.title = pageTitle("Help Center");
    if (searchParams?.get("focus") === "search") {
      searchRef.current?.focus();
    }
  }, [searchParams]);

  const q = query.trim().toLowerCase();

  const pageHits = useMemo(() => {
    if (!q) return [];
    return SHORTCUTS.filter((s) =>
      `${s.label} ${s.keys}`.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [q]);

  const results = useMemo(() => {
    return FAQS.filter((f) => {
      if (cat !== "all" && f.cat !== cat) return false;
      if (!q) return true;
      return `${f.q} ${f.a} ${f.tags}`.toLowerCase().includes(q);
    });
  }, [q, cat]);

  const pick = (key, fallback) => {
    const v = t(key);
    return v === key ? fallback : v;
  };

  return (
    <div className="w-full space-y-8 p-4 pb-12 sm:p-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#0a0f1e] via-[#0b1f1c] to-[#0a0f1e] p-6 sm:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0)] [background-size:22px_22px]"
        />
        <div className="relative">
          <Badge className="mb-3 border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20">
            <LifeBuoy className="mr-1 h-3 w-3" />
            {pick("help_center.hero_badge", "Help Center")}
          </Badge>
          <h1 className="max-w-xl text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {pick("help_center.hero_title", "How can we help?")}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            {pick(
              "help_center.hero_subtitle",
              "Search guides, browse topics, or chat with support — answers for every module in one place.",
            )}
          </p>
          <div className="relative mt-5 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("help_center.search_placeholder")}
              className="h-11 border-white/15 bg-white/10 pl-10 text-white placeholder:text-slate-500 focus-visible:ring-emerald-500"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500">
              {pick("help_center.popular", "Popular:")}
            </span>
            {POPULAR.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setQuery(p)}
                className="rounded-full border border-white/15 px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-emerald-400/40 hover:text-emerald-300"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quick pages — shown while searching */}
      {q ? (
        <section>
          <h2 className="text-base font-bold tracking-tight">
            {pick("help_center.pages_title", "Go to a page")}
          </h2>
          {pageHits.length > 0 ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {pageHits.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="group flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:bg-emerald-500/15"
                >
                  <ChevronRight className="h-4 w-4 shrink-0 text-emerald-500 transition-transform group-hover:translate-x-0.5" />
                  {s.label}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              {pick(
                "help_center.no_pages",
                "No matching pages — try the answers below.",
              )}
            </p>
          )}
        </section>
      ) : null}

      {/* Contact cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 transition-all hover:-translate-y-0.5 hover:bg-emerald-500/20"
        >
          <div className="flex items-start justify-between">
            <MessagesSquare className="h-5 w-5 text-emerald-500" />
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <p className="mt-2 text-sm font-bold">{t("footer.chat_with_us")}</p>
          <p className="text-xs text-muted-foreground">
            {t("help_center.whatsapp_desc")}
          </p>
        </a>
        {canOpen(SETUP_GUIDE_PATH) && (
          <Link
            href={SETUP_GUIDE_PATH}
            className="group rounded-xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:bg-accent"
          >
            <div className="flex items-start justify-between">
              <BookOpenText className="h-5 w-5 text-amber-500" />
              <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </div>
            <p className="mt-2 text-sm font-bold">
              {t("help_center.setup_guide")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("help_center.setup_guide_desc")}
            </p>
          </Link>
        )}
        <a
          href={SUPPORT_EMAIL_URL}
          className="group rounded-xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:bg-accent"
        >
          <div className="flex items-start justify-between">
            <Mail className="h-5 w-5 text-sky-500" />
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
          <p className="mt-2 text-sm font-bold">{SUPPORT_EMAIL}</p>
          <p className="text-xs text-muted-foreground">
            {t("help_center.email_desc")}
          </p>
        </a>
      </section>

      {/* In-app support tickets */}
      <section className="flex flex-col items-start gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
            <LifeBuoy className="h-5 w-5 text-emerald-500" />
          </span>
          <div>
            <p className="text-sm font-bold">
              {pick("help_center.ticket_title", "Report an issue, track the fix")}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {pick(
                "help_center.ticket_desc",
                "Submit a ticket with screenshots from any page. Our replies land here + in your notifications — no WhatsApp threads to lose.",
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => openSupportWidget()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-600"
          >
            <MessagesSquare className="h-4 w-4" />
            {pick("help_center.ticket_cta", "Submit a ticket")}
          </button>
          <button
            type="button"
            onClick={() => openSupportWidget()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 px-4 text-sm font-semibold transition-colors hover:bg-accent"
          >
            {pick("help_center.tickets_mine", "My tickets")}
          </button>
        </div>
      </section>

      {/* Topics */}
      <section>
        <h2 className="text-base font-bold tracking-tight">
          {pick("help_center.topics_title", "Browse by topic")}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {pick(
            "help_center.topics_subtitle",
            "Jump straight into the module you need help with.",
          )}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.filter((topic) => canOpen(topic.href)).map((topic) => (
            <Link
              key={topic.href + topic.fallbackTitle}
              href={topic.href}
              className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card p-4 transition-all hover:-translate-y-0.5 hover:bg-accent"
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                  topic.tint,
                )}
              >
                <topic.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">
                  {pick(topic.titleKey, topic.fallbackTitle)}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {pick(topic.descKey, topic.fallbackDesc)}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section>
        <h2 className="text-base font-bold tracking-tight">
          {pick("help_center.faq_title", "Frequently asked questions")}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {pick(
            "help_center.faq_subtitle",
            "Filter by area or search above — click a question to expand.",
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                cat === c.id
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-border/60 text-muted-foreground hover:border-emerald-500/40 hover:text-foreground",
              )}
            >
              {pick(c.labelKey, c.fallback)}
            </button>
          ))}
        </div>

        <Card className="mt-3 overflow-hidden">
          <CardContent className="p-0">
            {results.length > 0 ? (
              <Accordion type="single" collapsible className="w-full">
                {results.map((f) => (
                  <AccordionItem
                    key={f.q}
                    value={f.q}
                    className="px-4 last:border-b-0"
                  >
                    <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline">
                      {f.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground">
                      {f.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                {t("help_center.no_results")}
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Bottom CTA */}
      <section className="flex flex-col items-start gap-4 rounded-2xl border border-border/60 bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10">
            <Wallet className="h-5 w-5 text-emerald-500" />
          </span>
          <div>
            <p className="text-sm font-bold">
              {pick("help_center.still_title", "Still need help?")}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {pick(
                "help_center.still_desc",
                "Our team replies fast on WhatsApp, or email us with screenshots.",
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <a
            href={SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-600"
          >
            <MessagesSquare className="h-4 w-4" />
            {t("footer.chat_with_us")}
          </a>
          <a
            href={SUPPORT_EMAIL_URL}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 px-4 text-sm font-semibold transition-colors hover:bg-accent"
          >
            <Mail className="h-4 w-4" />
            {pick("help_center.email_us", "Email us")}
          </a>
        </div>
      </section>
    </div>
  );
}
