"use client";

import { useMemo, useState } from "react";
import { Banknote, CheckCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { FilterSelect } from "@/components/public/filter-select";
import { BillRow } from "@/components/money/bill-row";
import { inr } from "@/lib/format";
import { releaseStage, waitingOn } from "@/lib/money";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import type { Bill } from "@/types";

type Tab = "release" | "checks" | "released";

const AMOUNT = [
  { value: "all", label: "Any amount" },
  { value: "t1", label: "Up to ₹5,000" },
  { value: "t2", label: "₹5,001 – ₹25,000" },
  { value: "t3", label: "Above ₹25,000" },
];

export default function FinanceBillsPage() {
  return (
    <Guard action="finance.view" what="Bills to release">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: bills, isLoading } = useDemoQuery(["bills"], (s) => s.bills);
  const cfg = useDemo((s) => s.config);
  const clubs = useDemo((s) => s.clubs);
  const [tab, setTab] = useState<Tab>("release");
  const [mode, setMode] = useState("all");
  const [club, setClub] = useState("all");
  const [amount, setAmount] = useState("all");

  const filter = (b: Bill) => {
    if (mode !== "all" && b.releaseMode !== mode) return false;
    if (club !== "all" && b.clubId !== club) return false;
    if (amount === "t1" && b.amount > cfg.billTiers.tier1Max) return false;
    if (amount === "t2" && (b.amount <= cfg.billTiers.tier1Max || b.amount > cfg.billTiers.tier2Max)) return false;
    if (amount === "t3" && b.amount <= cfg.billTiers.tier2Max) return false;
    return true;
  };
  const groups = useMemo(() => {
    const ready = bills.filter((b) => b.status === "ready_for_release");
    const order = { confirm: 0, utr: 1, initiate: 2, done: 3 };
    return {
      release: ready.sort((a, b) => order[releaseStage(a)] - order[releaseStage(b)]),
      checks: bills.filter((b) => waitingOn(b, "finance", cfg)),
      released: bills.filter((b) => b.status === "released").sort((a, b) => (b.release?.releasedAt ?? "").localeCompare(a.release?.releasedAt ?? "")),
    };
  }, [bills, cfg]);
  const list = groups[tab].filter(filter);
  const total = list.reduce((t, b) => t + b.amount, 0);

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader title="Bills to release" description="Every release needs two Finance officers: one initiates, a different one confirms, then the UTR is recorded." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mb-3">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="release">Ready for release ({groups.release.length})</TabsTrigger>
          <TabsTrigger value="checks">Finance checks ({groups.checks.length})</TabsTrigger>
          <TabsTrigger value="released">Released ({groups.released.length})</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <FilterSelect label="Mode" value={mode} onChange={setMode} options={[{ value: "all", label: "Any mode" }, { value: "vendor", label: "To vendor" }, { value: "reimbursement", label: "Reimbursement" }]} />
        <FilterSelect label="Club" value={club} onChange={setClub} options={[{ value: "all", label: "All clubs" }, ...clubs.map((c) => ({ value: c.id, label: c.name }))]} />
        <FilterSelect label="Amount" value={amount} onChange={setAmount} options={AMOUNT} />
        <p className="text-sm text-muted-foreground sm:ml-auto">
          {list.length} bill{list.length === 1 ? "" : "s"} · <span className="font-semibold text-foreground tabular-nums">{inr(total)}</span>
        </p>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={tab === "checks" ? CheckCheck : Banknote} title="Nothing here" description={tab === "checks" ? "No bills are waiting for a finance check." : "Try clearing the filters."} />
      ) : (
        <Card className="py-0">
          <CardContent className="px-0">
            <ul className="divide-y">
              {list.map((b) => (
                <BillRow key={b.id} b={b} href={tab === "checks" ? `/app/bills/${b.id}` : `/app/finance/release/${b.id}`} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
