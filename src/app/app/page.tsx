"use client";

import Link from "next/link";
import { ArrowUpRight, Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { MfaBanner } from "@/components/shared/mfa";
import { DateIST } from "@/components/shared/date-ist";
import { PageSkeleton } from "@/components/shared/skeletons";
import { Icon } from "@/components/shared/icon";
import { useNavSections } from "@/components/layout/nav-list";
import { ROLE_LABEL } from "@/lib/can";
import { inr, pts } from "@/lib/format";
import { ordinal as _ordinal } from "@/lib/scoring";
import { budgetSummary, nextStep } from "@/lib/money";
import { DAY } from "@/lib/clock";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useShallow } from "zustand/react/shallow";
import { useCurrentUser, useDemo, useNow } from "@/store";
import { useBrcaStandings } from "@/store/selectors";
import type { User } from "@/types";

interface Stat {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  tone?: "default" | "amber" | "red" | "green";
}

function useStats(user: User): Stat[] {
  const now = useNow();
  const s = useDemo((st) => st);
  const standings = useBrcaStandings();
  const pendingSubs = s.submissions.filter((x) => x.status === "pending");
  const openRooms = s.rooms.filter((r) => r.status === "open" && r.memberIds.includes(user.id)).length;
  const weekAhead = s.competitions.filter(
    (c) => ["scheduled", "live"].includes(c.status) && Date.parse(c.startsAt) >= now - DAY && Date.parse(c.startsAt) <= now + 7 * DAY,
  );

  switch (user.role) {
    case "club_secy": {
      const comps = s.competitions.filter((c) => c.clubId === user.clubId);
      const b = budgetSummary(user.clubId!, s.budgets, s.bills);
      const items = s.inventory.filter((i) => i.holder.type === "club" && i.holder.id === user.clubId).length;
      return [
        { label: "Competitions", value: comps.length, hint: `${comps.filter((c) => c.status === "final").length} final · ${comps.filter((c) => ["scheduled", "live"].includes(c.status)).length} upcoming`, href: "/app/competitions" },
        { label: "My pending submissions", value: s.submissions.filter((x) => x.clubId === user.clubId && ["pending", "draft"].includes(x.status) && s.users.find((u) => u.id === x.submittedBy)?.role === "club_secy").length, hint: "Drafts and awaiting approval", href: "/app/submissions", tone: "amber" },
        { label: "Budget remaining", value: inr(b.remaining), hint: `of ${inr(b.allocated)} · ${inr(b.spent)} spent`, href: "/app/budget", tone: "green" },
        { label: "Items held", value: items, hint: `${openRooms} open issue room${openRooms === 1 ? "" : "s"}`, href: "/app/inventory" },
      ];
    }
    case "hostel_secy": {
      const row = standings.find((r) => r.hostelId === user.hostelId);
      const borrowed = s.borrowRequests.filter((b) => b.borrower.type === "hostel" && b.borrower.id === user.hostelId && b.status === "handed_over");
      const overdue = borrowed.filter((b) => Date.parse(b.dueAt) < now).length;
      return [
        { label: "BRCA Trophy rank", value: row ? _ordinal(row.rank) : "—", hint: row ? `${pts(row.total)} points` : undefined, href: "/standings", tone: "green" },
        { label: "Events this week", value: weekAhead.length, hint: "Live and scheduled", href: "/calendar" },
        { label: "Borrowed items", value: borrowed.length, hint: overdue ? `${overdue} overdue` : "None overdue", href: "/app/inventory", tone: overdue ? "red" : "default" },
        { label: "Open issue rooms", value: openRooms, href: "/app/rooms" },
      ];
    }
    case "gsec":
    case "dgsec": {
      const billsWaiting = s.bills.filter((b) => b.status === "submitted").length;
      return [
        { label: "Submissions to review", value: pendingSubs.length, hint: `${pendingSubs.filter((x) => x.escalatedAt).length} escalated (96 h)`, href: "/app/approvals", tone: "amber" },
        { label: "Bills awaiting approval", value: billsWaiting, hint: "GSec / DGSec tier", href: "/app/approvals", tone: "amber" },
        { label: "DGSec decisions", value: s.submissions.filter((x) => x.decisions.some((d) => d.role === "dgsec")).length, hint: user.role === "gsec" ? "You can override these" : "GSec can override these", href: "/app/approvals" },
        { label: "Open issue rooms", value: openRooms, href: "/app/rooms" },
      ];
    }
    case "fic": {
      const ficBills = s.bills.filter((b) => nextStep(b, s.config) === "fic" && b.status === "approved");
      const totalAlloc = s.budgets.reduce((t, b) => t + b.allocated, 0);
      const spent = s.bills.filter((b) => b.status === "released").reduce((t, b) => t + b.amount, 0);
      return [
        { label: "Bills awaiting FIC", value: ficBills.length, hint: "Above ₹25,000", href: "/app/approvals", tone: "amber" },
        { label: "Spent this tenure", value: inr(spent), hint: `of ${inr(totalAlloc)} allocated`, href: "/app/oversight" },
        { label: "Open issue rooms", value: s.rooms.filter((r) => r.status === "open").length, href: "/app/rooms" },
        { label: "Audit integrity", value: "Verified", hint: `Block #${s.logBlocks.filter((b) => b.sealedAt).length} anchored`, href: "/integrity", tone: "green" },
      ];
    }
    case "finance": {
      const ready = s.bills.filter((b) => b.status === "ready_for_release");
      const awaiting = ready.filter((b) => b.release && !b.release.confirmedAt);
      const checks = s.bills.filter((b) => nextStep(b, s.config) === "finance_check" && ["submitted", "approved"].includes(b.status));
      const collected = s.payments.filter((p) => p.status === "captured").reduce((t, p) => t + p.amount, 0);
      return [
        { label: "Ready for release", value: ready.length, hint: inr(ready.reduce((t, b) => t + b.amount, 0)), href: "/app/finance/bills", tone: "green" },
        { label: "Awaiting 2nd confirmation", value: awaiting.length, hint: "Two-person rule", href: "/app/finance/bills", tone: "amber" },
        { label: "Finance checks", value: checks.length, hint: "Bills above ₹5,000", href: "/app/approvals" },
        { label: "Class collections", value: inr(collected), hint: `${s.payments.length} payments`, href: "/app/finance/collections" },
      ];
    }
    case "admin": {
      return [
        { label: "Users", value: s.users.length, hint: `${s.users.filter((u) => u.mfa === "none").length} without MFA`, href: "/app/admin/users" },
        { label: "Inventory items", value: s.inventory.length, hint: `${s.inventory.filter((i) => ["needs_repair", "unusable"].includes(i.condition)).length} need attention`, href: "/app/admin/inventory" },
        { label: "Borrow requests", value: s.borrowRequests.filter((b) => b.status === "requested").length, hint: "Waiting for the store", href: "/app/admin/inventory", tone: "amber" },
        { label: "Audit entries", value: s.auditEntries.length, hint: `${s.logBlocks.length} log blocks`, href: "/app/admin/audit" },
      ];
    }
    default:
      return [];
  }
}

const TONE = {
  default: "",
  amber: "border-l-4 border-l-amber",
  red: "border-l-4 border-l-destructive",
  green: "border-l-4 border-l-emerald-500",
};

export default function DashboardPage() {
  const user = useCurrentUser();
  return (
    <Guard action="workspace.view" what="Workspace">
      <Dashboard user={user} />
    </Guard>
  );
}

function Dashboard({ user }: { user: User }) {
  const { isLoading } = useDemoQuery(["dashboard", user.id], () => null);
  const stats = useStats(user);
  const notifications = useDemo(useShallow((s) => s.notifications.filter((n) => n.userId === user.id).slice(0, 5)));
  const groups = useNavSections().filter((g) => g.section !== "explore" && g.section !== "mine");
  const club = useDemo((s) => s.clubs.find((c) => c.id === user.clubId));
  const hostel = useDemo((s) => s.hostels.find((h) => h.id === user.hostelId));

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        eyebrow={ROLE_LABEL[user.role] + (user.role === "club_secy" ? ` · ${club?.name}` : user.role === "hostel_secy" ? ` · ${hostel?.name}` : "")}
        title={`Hello, ${user.name.replace(/^Prof\.\s*/, "Prof. ").split(" ").slice(0, user.name.startsWith("Prof") ? 3 : 1).join(" ")}`}
        description={user.title}
      />
      <MfaBanner />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((st) => (
          <Link key={st.label} href={st.href ?? "#"} className="group">
            <Card className={cn("h-full transition-shadow group-hover:shadow-md", TONE[st.tone ?? "default"])}>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{st.label}</p>
                  <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                <p className="mt-2 font-serif text-3xl font-semibold tabular-nums">{st.value}</p>
                {st.hint && <p className="mt-1 text-xs text-muted-foreground">{st.hint}</p>}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Bell className="size-4" /> Latest notifications
            </CardTitle>
            <Button asChild size="sm" variant="ghost">
              <Link href="/notifications">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {notifications.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/notifications"} className="flex gap-3 py-2.5 hover:opacity-80">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-amber")} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-sm", !n.read && "font-semibold")}>{n.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      <DateIST iso={n.at} mode="relative" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your tools</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
            {groups
              .flatMap((g) => g.items)
              .filter((r) => r.pattern !== "/app")
              .map((r) => (
                <Link key={r.pattern} href={r.pattern} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm font-medium hover:bg-accent">
                  <Icon name={r.icon} className="size-4 shrink-0 text-bronze" />
                  <span className="truncate">{r.label}</span>
                </Link>
              ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
