"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { CHANNELS, KIND_HINT, KIND_LABEL, LOCKED_KINDS } from "@/lib/collab";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";
import type { NotificationKind } from "@/types";

const KINDS: NotificationKind[] = ["action", "my_items", "affects_me", "rooms", "security"];

export default function PreferencesPage() {
  return (
    <Guard action="notifications.view" what="Notification preferences">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { data: prefs, isLoading } = useDemoQuery(["prefs", user.id], (s) => s.prefs[user.id]);
  const setPref = useDemo((s) => s.setPref);
  if (isLoading || !prefs) return <PageSkeleton />;

  return (
    <>
      <Link href="/notifications" className="text-sm text-muted-foreground hover:underline">
        ← Notifications
      </Link>
      <PageHeader className="mt-2" title="Notification preferences" description="Choose where each kind of notification reaches you." />

      <Card>
        <CardHeader>
          <CardTitle>Channels</CardTitle>
          <CardDescription>Email goes to {user.email || "your account email"}. Push needs the portal installed on your phone.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="hidden grid-cols-[1fr_repeat(3,5rem)] border-b px-6 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:grid">
            <span>Kind</span>
            {CHANNELS.map((c) => (
              <span key={c.key} className="text-center">
                {c.label}
              </span>
            ))}
          </div>
          <ul className="divide-y">
            {KINDS.map((k) => {
              const locked = LOCKED_KINDS.includes(k);
              return (
                <li key={k} className="grid gap-3 px-6 py-4 sm:grid-cols-[1fr_repeat(3,5rem)] sm:items-center">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-medium">
                      {KIND_LABEL[k]} {locked && <Lock className="size-3.5 text-muted-foreground" />}
                    </p>
                    <p className="text-xs text-muted-foreground">{KIND_HINT[k]}</p>
                  </div>
                  <div className="flex gap-6 sm:contents">
                    {CHANNELS.map((c) => {
                      const sw = (
                        <Switch
                          checked={locked || prefs[k][c.key]}
                          disabled={locked}
                          aria-label={`${KIND_LABEL[k]} by ${c.label}`}
                          onCheckedChange={(on) => {
                            setPref(k, c.key, on);
                            toast.success(`${KIND_LABEL[k]}: ${c.label} ${on ? "on" : "off"}`);
                          }}
                        />
                      );
                      return (
                        <div key={c.key} className="flex items-center gap-2 sm:justify-center">
                          {locked ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span tabIndex={0}>{sw}</span>
                              </TooltipTrigger>
                              <TooltipContent>{KIND_LABEL[k]} notifications can&apos;t be turned off</TooltipContent>
                            </Tooltip>
                          ) : (
                            sw
                          )}
                          <span className="text-xs text-muted-foreground sm:hidden">{c.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
