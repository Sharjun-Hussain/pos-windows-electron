"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { History, ShieldCheck, SlidersHorizontal, User } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import DetailsTab from "./DetailsTab";
import HistoryTab from "./HistoryTab";
import { Face } from "./Photo";
import PreferencesTab from "./PreferencesTab";
import SecurityTab from "./SecurityTab";

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "history", label: "Login history", icon: History },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
];

export default function ProfilePage() {
  const { data: session } = useSession();
  const asked = useSearchParams().get("tab");
  const tab = TABS.some(({ id }) => id === asked) ? asked : "profile";
  // A tab loads when it is first opened, then stays: typed text and backup
  // codes must not vanish because someone looked at another tab.
  const [opened, setOpened] = useState([tab]);
  if (!opened.includes(tab)) setOpened([...opened, tab]);
  // Goes up after a security change, so the history loads again.
  const [changes, setChanges] = useState(0);
  const onActivity = () => setChanges((n) => n + 1);

  const user = session?.user;
  const role = user?.roles?.[0]?.name || user?.roles?.[0];
  const views = {
    profile: <DetailsTab onActivity={onActivity} />,
    security: <SecurityTab onActivity={onActivity} />,
    history: <HistoryTab changes={changes} />,
    preferences: <PreferencesTab />,
  };

  return (
    <Tabs.Root
      value={tab}
      orientation="vertical"
      onValueChange={(id) =>
        window.history.replaceState(null, "", `?tab=${id}`)
      }
      className="grid w-full items-start gap-x-14 gap-y-8 px-4 py-6 sm:px-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:px-8 lg:py-8"
    >
      <div className="min-w-0 lg:sticky lg:top-8">
        <header className="flex items-center gap-4 lg:flex-col lg:items-start lg:px-3">
          <Face user={user} className="h-14 w-14 text-lg lg:h-16 lg:w-16" />
          <div className="min-w-0 max-w-full">
            <h1 className="break-words text-lg font-semibold leading-6 tracking-tight text-foreground">
              {user?.name || "Your profile"}
            </h1>
            <p className="mt-0.5 break-words text-[13px] leading-5 text-muted-foreground">
              {[role, user?.organization?.name].filter(Boolean).join(", ")}
            </p>
          </div>
        </header>
        <Tabs.List
          aria-label="Profile pages"
          className="-mx-4 mt-6 flex overflow-x-auto sm:gap-1 border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:mt-7 lg:flex-col lg:border-0"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <Tabs.Trigger
              key={id}
              value={id}
              className="group flex h-11 shrink-0 items-center gap-2.5 whitespace-nowrap border-b-2 border-transparent px-2.5 sm:px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 data-[state=active]:border-emerald-600 data-[state=active]:text-foreground lg:h-10 lg:rounded-lg lg:border-0 lg:hover:bg-muted/60 lg:data-[state=active]:bg-muted"
            >
              <Icon className="hidden h-4 w-4 group-data-[state=active]:text-emerald-600 dark:group-data-[state=active]:text-emerald-400 lg:block" />
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </div>
      <div className="min-w-0">
        {TABS.map(({ id }) => (
          <Tabs.Content
            key={id}
            value={id}
            forceMount={opened.includes(id) || undefined}
            className="outline-none fade-in slide-in-from-bottom-2 duration-300 data-[state=active]:animate-in data-[state=inactive]:hidden motion-reduce:animate-none"
          >
            {views[id]}
          </Tabs.Content>
        ))}
      </div>
    </Tabs.Root>
  );
}
