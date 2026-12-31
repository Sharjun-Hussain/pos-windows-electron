"use client";

import {
  LayoutGrid, Monitor, Plus, PlusCircle,
  ShoppingCart, Store, Tag, UserPlus, Wallet
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { NotificationDropdown } from "@/components/notifications/NotificationDropdown";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { PageSearch } from "./PageSearch";
import css from "./topbar.module.css";
import { UserWorkspaceMenu } from "./UserWorkspaceMenu";

/** Search, POS, New, apps, bell and profile: the same on the dashboard and every ERP page. */
export function TopbarActions() {
  const router = useRouter();
  const { data: session } = useSession();
  const { business, canOpen } = useAppSettings();
  const quickLinks = [
    { href: "/pos", icon: ShoppingCart, iconColor: "text-emerald-600", label: "New Sale", sep: true },
    business?.daraz_enabled ? { href: "/daraz", icon: Store, iconColor: "text-orange-500", label: "Daraz Sale", sep: true } : null,
    { href: "/products/new", icon: PlusCircle, iconColor: "text-blue-500", label: "New Product", sep: false },
    { href: "/brand", icon: Tag, iconColor: "text-indigo-500", label: "New Brand", sep: false },
    { href: "/expenses/new", icon: Wallet, iconColor: "text-emerald-500", label: "New Expense", sep: false },
    { href: "/customers", icon: UserPlus, iconColor: "text-orange-500", label: "New Customer", sep: false }
  ].filter((item) => item && canOpen(item.href));

  return (
    <>
      <PageSearch create={quickLinks} />

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {canOpen("/pos") && (
          <Button
            variant="outline"
            asChild
            className={cn(css.pos, "size-9 gap-2 rounded-lg p-0 text-[13px] font-medium md:w-auto md:px-3")}
          >
            <Link href="/pos" aria-label="Open POS">
              <Monitor className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">POS</span>
            </Link>
          </Button>
        )}

        {quickLinks.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label="Make something new"
                className={cn(css.new, "size-9 gap-1.5 rounded-lg border-none bg-emerald-700 p-0 text-[13px] font-medium text-white hover:bg-emerald-800 md:w-auto md:px-3")}
              >
                <Plus className="size-4" />
                <span className="hidden md:inline">New</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-56 rounded-2xl p-2">
              {quickLinks.map((item, index) => (
                <div key={item.href}>
                  <DropdownMenuItem
                    asChild
                    className="cursor-pointer rounded-xl px-2 py-2 animate-in fade-in slide-in-from-top-1 duration-300 motion-reduce:animate-none"
                    style={{ animationFillMode: "both", animationDelay: `${index * 30}ms` }}
                  >
                    <Link href={item.href} className="flex items-center gap-3">
                      <span className="flex size-8 items-center justify-center rounded-lg bg-muted">
                        <item.icon className={cn("size-4", item.iconColor)} />
                      </span>
                      <span className="text-sm">{item.label}</span>
                    </Link>
                  </DropdownMenuItem>
                  {item.sep && <DropdownMenuSeparator />}
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/apps")}
          aria-label="Apps"
          title="Apps"
          className={cn(css.apps, "hidden size-9 text-muted-foreground hover:text-foreground sm:inline-flex")}
        >
          <LayoutGrid className="size-4" />
        </Button>

        <NotificationDropdown session={session} />

        <UserWorkspaceMenu id="dashboard-user-menu" className="ml-1 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:[&>svg]:hidden" />
      </div>
    </>
  );
}
