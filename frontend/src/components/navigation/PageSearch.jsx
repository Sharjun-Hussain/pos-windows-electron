"use client";

import { Clock, Receipt, Search, Settings, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useNavigationStore } from "@/store/useNavigationStore";
import { usePageListStore } from "@/store/usePageListStore";
import css from "./topbar.module.css";

// Other words people type for a page.
const WORDS = {
  "/pos": "billing bill sale cashier counter",
  "/products": "items goods stock",
  "/barcode": "label sticker print",
  "/inventory/stock": "quantity balance warehouse",
  "/inventory/transfers": "move branch",
  "/purchase/grn": "goods received receive",
  "/purchase/purchase-orders": "po buy order supplier",
  "/purchase/suppliers": "vendor",
  "/purchase/returns": "send back supplier",
  "/customers": "client buyer credit",
  "/sales": "bills history",
  "/sales/invoices": "bill",
  "/sales/quotations": "quote estimate",
  "/sales/returns": "refund",
  "/expenses": "cost spend",
  "/users": "staff login role permission",
  "/employees": "staff",
  "/report-layout": "print design",
  "/invoice-builder": "bill design print template",
  "/audit-logs": "history who changed",
};

const ACCOUNT = [
  { url: "/profile", title: "My profile", icon: UserRound, words: "password" },
  {
    url: "/subscription",
    title: "Plan and bills",
    icon: Receipt,
    words: "subscription renew upgrade payment",
  },
  { url: "/settings", title: "Settings", icon: Settings, words: "setup" },
];

function Row({ item, note, group, onOpen }) {
  const Icon = item.icon;
  return (
    <CommandItem
      value={`${group} ${item.title} ${item.url}`}
      keywords={[item.title, note || "", WORDS[item.url] || item.words || ""]}
      onSelect={() => onOpen(item.url)}
      className={cn(
        css.row,
        "cursor-pointer gap-3 rounded-lg data-[selected=true]:bg-emerald-600/10",
      )}
    >
      <span
        className={cn(
          css.rowIcon,
          "flex size-8 items-center justify-center rounded-lg bg-muted text-foreground/70",
        )}
      >
        {Icon && <Icon className="size-4! text-current" aria-hidden="true" />}
      </span>
      <span className="truncate text-foreground">{item.title}</span>
      {note && (
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
          {note}
        </span>
      )}
    </CommandItem>
  );
}

/** Jump to any page: the box in the topbar, or Ctrl + K. `create` are the "New ..." links. */
export function PageSearch({ create = [] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const sections = usePageListStore((state) => state.sections);
  const history = useNavigationStore((state) => state.history);

  useEffect(() => {
    const onKey = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setOpen((now) => !now);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const recent = useMemo(() => {
    const pages = new Map(
      [...sections.flatMap((section) => section.items), ...ACCOUNT].map(
        (page) => [page.url, page],
      ),
    );
    // The last one is the page they are on now.
    const seen = history.slice(0, -1).reverse();
    return [...new Set(seen.map((path) => path.split("?")[0]))]
      .map((path) => pages.get(path))
      .filter(Boolean)
      .slice(0, 4);
  }, [sections, history]);

  const change = (next) => {
    setOpen(next);
    if (!next) setQuery("");
  };
  const go = (url) => {
    change(false);
    router.push(url);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search pages"
        aria-keyshortcuts="Control+K"
        className={cn(
          css.search,
          "flex size-9 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-emerald-600 lg:w-52 lg:justify-start lg:border lg:border-border lg:bg-muted/40 lg:px-3 xl:w-72",
        )}
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden flex-1 truncate text-left text-[13px] lg:block">
          Search pages
        </span>
        <kbd className="hidden rounded border border-border bg-background px-1.5 font-sans text-xs leading-5 xl:block">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={change}
        title="Search pages"
        description="Type the name of a page and press Enter to open it."
        className="top-[12vh] translate-y-0 rounded-2xl sm:max-w-xl"
        showCloseButton={false}
      >
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Where do you want to go?"
          className="text-base"
        />
        <CommandList className="max-h-[min(60vh,440px)] py-2">
          <CommandEmpty>
            Nothing found for “{query}”. Try a shorter word.
          </CommandEmpty>
          {!query && recent.length > 0 && (
            <CommandGroup heading="Opened before">
              {recent.map((page) => (
                <Row
                  key={page.url}
                  item={{ ...page, icon: Clock }}
                  group="recent"
                  onOpen={go}
                />
              ))}
            </CommandGroup>
          )}
          {create.length > 0 && (
            <CommandGroup heading="Make something new">
              {create.map((link) => (
                <Row
                  key={link.href}
                  item={{
                    url: link.href,
                    title: link.label,
                    icon: link.icon,
                    words: "add create make",
                  }}
                  group="create"
                  onOpen={go}
                />
              ))}
            </CommandGroup>
          )}
          {sections.length > 0 && (
            <CommandGroup heading="Pages">
              {sections.flatMap((section) =>
                section.items.map((page) => (
                  <Row
                    key={`${section.title}${page.url}`}
                    item={page}
                    note={section.title === page.title ? "" : section.title}
                    group={section.title}
                    onOpen={go}
                  />
                )),
              )}
            </CommandGroup>
          )}
          <CommandGroup heading="Your account">
            {ACCOUNT.map((page) => (
              <Row key={page.url} item={page} group="account" onOpen={go} />
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
