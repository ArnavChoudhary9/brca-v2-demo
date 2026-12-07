"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BellOff, CheckCheck, CircleAlert, MessagesSquare, Package, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { KIND_LABEL } from "@/lib/collab";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useShallow } from "zustand/react/shallow";
import { useCurrentUser, useDemo } from "@/store";
import type { Notification, NotificationKind } from "@/types";

type Tab = "all" | NotificationKind;
const TABS: Tab[] = ["all", "action", "my_items", "affects_me", "rooms", "security"];

const KIND_ICON: Record<NotificationKind, [LucideIcon, string]> = {
  action: [CircleAlert, "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300"],
  my_items: [Package, "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-300"],
  affects_me: [Sparkles, "bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-300"],
  rooms: [MessagesSquare, "bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-300"],
  security: [ShieldCheck, "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-300"],
};

export default function NotificationsPage() {
  return (
    <Guard action="notifications.view" what="Notifications">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const router = useRouter();
  const { data: mine, isLoading } = useDemoQuery(
    ["notifications", user.id],
    useShallow((s) => s.notifications.filter((n) => n.userId === user.id)),
  );
  const markRead = useDemo((s) => s.markNotificationRead);
  const markAllRead = useDemo((s) => s.markAllRead);
  const [tab, setTab] = useState<Tab>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: 0, action: 0, my_items: 0, affects_me: 0, rooms: 0, security: 0 };
    for (const n of mine) {
      if (n.read) continue;
      c.all++;
      c[n.kind]++;
    }
    return c;
  }, [mine]);

  if (isLoading) return <PageSkeleton />;

  const rows = mine
    .filter((n) => tab === "all" || n.kind === tab)
    .filter((n) => !unreadOnly || !n.read)
    .sort((a, b) => b.at.localeCompare(a.at));

  const open = (n: Notification) => {
    markRead(n.id);
    if (n.href) router.push(n.href);
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        description={`${counts.all} unread. Action needed and security alerts always reach you.`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={markAllRead} disabled={!counts.all}>
              <CheckCheck /> Mark all read
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/notifications/preferences">
                <Settings2 /> Preferences
              </Link>
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="-mx-1 max-w-full overflow-x-auto px-1">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList>
              {TABS.map((t) => (
                <TabsTrigger key={t} value={t} className="gap-1.5">
                  {t === "all" ? "All" : KIND_LABEL[t]}
                  {counts[t] > 0 && <span className="rounded-full bg-amber px-1.5 text-[10px] font-bold text-plum">{counts[t]}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} className="accent-primary" />
          Unread only
        </label>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={BellOff} title="You're all caught up" description={unreadOnly ? "No unread notifications here." : "Nothing in this tab yet."} />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y">
            {rows.map((n) => {
              const [I, tone] = KIND_ICON[n.kind];
              return (
                <li key={n.id} className={cn("flex items-start gap-3 p-3 sm:p-4", !n.read && "bg-amber/5")}>
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
                    <I className="size-4" />
                  </span>
                  <button className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
                    <span className="flex items-center gap-2">
                      {!n.read && <span className="size-2 shrink-0 rounded-full bg-amber" aria-label="Unread" />}
                      <span className={cn("text-sm", !n.read ? "font-semibold" : "font-medium")}>{n.title}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {KIND_LABEL[n.kind]} · <DateIST iso={n.at} mode="relative" />
                    </span>
                  </button>
                  {!n.read && (
                    <Button variant="ghost" size="sm" className="shrink-0 text-xs" onClick={() => markRead(n.id)}>
                      Mark read
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
