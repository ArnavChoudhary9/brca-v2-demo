"use client";

import Link from "next/link";
import { ArrowUpRight, Eye, MessagesSquare, Receipt, ShieldAlert, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { EmptyState } from "@/components/shared/empty-state";
import { HashChip } from "@/components/shared/hash-chip";
import { MfaBanner } from "@/components/shared/mfa";
import { BudgetBar } from "@/components/money/budget-bar";
import { BillRow } from "@/components/money/bill-row";
import { inr } from "@/lib/format";
import { budgetSummary, waitingOn } from "@/lib/money";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";

export default function OversightPage() {
  return (
    <Guard action="oversight.view" what="Oversight">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: bills, isLoading } = useDemoQuery(["oversight"], (s) => s.bills);
  const budgets = useDemo((s) => s.budgets);
  const clubs = useDemo((s) => s.clubs);
  const cfg = useDemo((s) => s.config);
  const subs = useDemo((s) => s.submissions);
  const rooms = useDemo((s) => s.rooms);
  const blocks = useDemo((s) => s.logBlocks);
  const users = useDemo((s) => s.users);

  const rows = clubs.map((c) => ({ club: c, b: budgetSummary(c.id, budgets, bills) })).sort((a, b) => b.b.allocated - a.b.allocated);
  const total = rows.reduce(
    (t, r) => ({ allocated: t.allocated + r.b.allocated, committed: t.committed + r.b.committed, spent: t.spent + r.b.spent, remaining: t.remaining + r.b.remaining }),
    { allocated: 0, committed: 0, spent: 0, remaining: 0 },
  );
  const forFic = bills.filter((b) => waitingOn(b, "fic", cfg));
  const overrides = subs.filter((x) => x.overriddenByGsec);
  const openRooms = rooms.filter((r) => r.status === "open");
  const sealed = blocks.filter((b) => b.sealedAt);
  const lastAnchored = [...blocks].reverse().find((b) => b.anchoredAt);

  if (isLoading) return <PageSkeleton />;
  const tiles = [
    { label: "Spent this tenure", value: inr(total.spent), hint: `of ${inr(total.allocated)} allocated`, icon: Receipt, href: "#budgets" },
    { label: "Bills awaiting you", value: forFic.length, hint: `Above ${inr(cfg.billTiers.tier2Max)}`, icon: Eye, href: "#fic" },
    { label: "Open issue rooms", value: openRooms.length, hint: `${rooms.length - openRooms.length} closed`, icon: MessagesSquare, href: "/app/rooms" },
    { label: "Audit integrity", value: "Verified", hint: `${sealed.length} sealed blocks`, icon: ShieldCheck, href: "/integrity" },
  ];

  return (
    <>
      <PageHeader eyebrow="Faculty-in-Charge" title="Oversight" description="Where the money stands, what needs your sign-off, and whether the record can be trusted." />
      <MfaBanner />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardContent className="pt-5">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <t.icon className="size-3.5" /> {t.label}
                </p>
                <p className="mt-2 font-serif text-3xl font-semibold tabular-nums">{t.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card id="budgets" className="min-w-0 lg:col-span-3">
          <CardHeader>
            <CardTitle>Budget vs spend by club</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <BudgetBar b={total} />
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Club</TableHead>
                    <TableHead className="w-2/5">Use</TableHead>
                    <TableHead className="text-right">Spent</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ club, b }) => (
                    <TableRow key={club.id}>
                      <TableCell>
                        <ClubChip clubId={club.id} />
                      </TableCell>
                      <TableCell className="min-w-32">
                        <BudgetBar b={b} compact />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {inr(b.spent)}
                        <span className="block text-[11px] text-muted-foreground">{b.allocated ? Math.round((b.spent / b.allocated) * 100) : 0}% used</span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{inr(b.allocated)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card id="fic" className="gap-0 py-0">
            <CardHeader className="py-4">
              <CardTitle>Bills awaiting your approval</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {forFic.length === 0 ? (
                <p className="px-6 pb-4 text-sm text-muted-foreground">Nothing waiting.</p>
              ) : (
                <ul className="divide-y border-t">
                  {forFic.map((b) => (
                    <BillRow key={b.id} b={b} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="size-4" /> Recent GSec overrides
              </CardTitle>
            </CardHeader>
            <CardContent>
              {overrides.length === 0 ? (
                <EmptyState title="No overrides" description="GSec hasn't overridden any DGSec decision this tenure." className="py-6" />
              ) : (
                <ul className="space-y-3 text-sm">
                  {overrides.slice(0, 5).map((x) => {
                    const d = x.decisions.findLast((y) => y.action === "override");
                    return (
                      <li key={x.id}>
                        <Link href={`/app/approvals?item=${x.id}`} className="group block">
                          <p className="font-medium group-hover:underline">
                            {x.title} <ArrowUpRight className="inline size-3" />
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {users.find((u) => u.id === d?.byUserId)?.name ?? "GSec"} {d && <DateIST iso={d.at} mode="relative" />}
                            {d?.reason && ` · “${d.reason}”`}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" /> Integrity
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                Audit log chain verified across {sealed.length} sealed blocks.
                {lastAnchored?.anchoredAt && (
                  <>
                    {" "}Last anchored to Bitcoin <DateIST iso={lastAnchored.anchoredAt} mode="relative" />.
                  </>
                )}
              </p>
              {lastAnchored && <HashChip hash={lastAnchored.hash} label={`Block #${lastAnchored.no}`} />}
              <p>
                <Link href="/integrity" className="text-sm underline">
                  Open the integrity page
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
