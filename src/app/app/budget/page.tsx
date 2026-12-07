"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { BudgetBar } from "@/components/money/budget-bar";
import { BillRow } from "@/components/money/bill-row";
import { inr } from "@/lib/format";
import { budgetSummary } from "@/lib/money";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";
import type { Bill } from "@/types";

type Tab = "open" | "paid" | "closed";
const OPEN: Bill["status"][] = ["draft", "submitted", "approved", "ready_for_release", "returned"];

export default function BudgetPage() {
  return (
    <Guard action="bill.raise" what="Budget & bills">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { data: bills, isLoading } = useDemoQuery(["bills"], (s) => s.bills);
  const budgets = useDemo((s) => s.budgets);
  const club = useDemo((s) => s.clubs.find((c) => c.id === user.clubId));
  const [tab, setTab] = useState<Tab>("open");
  const mine = useMemo(() => bills.filter((b) => b.clubId === user.clubId), [bills, user.clubId]);
  const summary = budgetSummary(user.clubId ?? "", budgets, bills);
  const groups: Record<Tab, Bill[]> = {
    open: mine.filter((b) => OPEN.includes(b.status)),
    paid: mine.filter((b) => b.status === "released"),
    closed: mine.filter((b) => b.status === "rejected"),
  };
  const list = groups[tab];

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader
        eyebrow={`${club?.name} · 2026–27`}
        title="Budget & bills"
        description="Bills you submit are committed against the budget straight away; they count as spent once Finance releases the money."
        actions={
          <Button asChild>
            <Link href="/app/bills/new">
              <Plus /> Raise a bill
            </Link>
          </Button>
        }
      />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-baseline justify-between gap-2">
            <span>Club budget</span>
            <span className="font-serif text-2xl tabular-nums">
              {inr(summary.remaining)} <span className="text-sm font-normal text-muted-foreground">left</span>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <BudgetBar b={summary} />
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mb-3">
        <TabsList>
          <TabsTrigger value="open">Open ({groups.open.length})</TabsTrigger>
          <TabsTrigger value="paid">Paid ({groups.paid.length})</TabsTrigger>
          <TabsTrigger value="closed">Rejected ({groups.closed.length})</TabsTrigger>
        </TabsList>
      </Tabs>
      {list.length === 0 ? (
        <EmptyState icon={Receipt} title="No bills here" description={tab === "open" ? "Raise a bill for a vendor, or claim back money you paid yourself." : "Nothing yet."} />
      ) : (
        <Card className="py-0">
          <CardContent className="px-0">
            <ul className="divide-y">
              {list.map((b) => (
                <BillRow key={b.id} b={b} club={false} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
