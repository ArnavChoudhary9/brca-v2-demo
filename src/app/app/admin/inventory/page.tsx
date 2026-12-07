"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, ClipboardCheck, CircleAlert, CircleHelp, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateIST } from "@/components/shared/date-ist";
import { FilterSelect } from "@/components/public/filter-select";
import { BorrowCard } from "@/components/inventory/borrow-card";
import { ConditionBadge, useHolderLabel } from "@/components/inventory/bits";
import { inr } from "@/lib/format";
import { CONDITION_LABEL, CONDITIONS, isActiveBorrow } from "@/lib/inventory";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { InventoryItem, StockCheck } from "@/types";

type Tab = "items" | "requests" | "check";
const TABS: Tab[] = ["items", "requests", "check"];

export default function AdminInventoryPage() {
  return (
    <Guard action="inventory.admin" what="Central store">
      <Suspense fallback={<PageSkeleton />}>
        <Body />
      </Suspense>
    </Guard>
  );
}

function Body() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: inventory, isLoading } = useDemoQuery(["inventory"], (s) => s.inventory);
  const requests = useDemo((s) => s.borrowRequests);
  const checks = useDemo((s) => s.stockChecks);
  const tab = (TABS.includes(params.get("tab") as Tab) ? params.get("tab") : "items") as Tab;
  const setTab = (t: Tab) => router.replace(`${pathname}?tab=${t}`, { scroll: false });
  const storeReqs = requests.filter((b) => b.lender.type === "store");
  const openCheck = checks.find((c) => c.status === "in_progress");

  if (isLoading) return <PageSkeleton />;
  const value = inventory.filter((i) => i.status !== "written_off").reduce((t, i) => t + i.value, 0);
  return (
    <>
      <PageHeader
        title="Central store"
        description={`${inventory.length} items on the register, worth ${inr(value)}. Track who holds what, where it is and what state it's in.`}
        actions={
          <Button variant={openCheck ? "default" : "outline"} onClick={() => setTab("check")}>
            <ClipboardCheck /> {openCheck ? "Continue stock check" : "Stock check"}
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mb-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="items">All items</TabsTrigger>
          <TabsTrigger value="requests">Store requests ({storeReqs.filter(isActiveBorrow).length})</TabsTrigger>
          <TabsTrigger value="check">Stock check {openCheck && "(in progress)"}</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "items" && <Items items={inventory} />}
      {tab === "requests" &&
        (storeReqs.length === 0 ? (
          <EmptyState title="No requests for store items" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {[...storeReqs]
              .sort((a, b) => Number(!isActiveBorrow(a)) - Number(!isActiveBorrow(b)) || b.requestedAt.localeCompare(a.requestedAt))
              .map((b) => (
                <BorrowCard key={b.id} b={b} lender onOpenItem={(id) => router.push(`/app/admin/inventory/${id}`)} />
              ))}
          </div>
        ))}
      {tab === "check" && <StockCheckPanel items={inventory} checks={checks} />}
    </>
  );
}

function Items({ items }: { items: InventoryItem[] }) {
  const label = useHolderLabel();
  const [q, setQ] = useState("");
  const [holder, setHolder] = useState("all");
  const [cond, setCond] = useState("all");
  const [status, setStatus] = useState("all");
  const list = items.filter(
    (i) =>
      (holder === "all" || i.holder.type === holder) &&
      (cond === "all" || i.condition === cond) &&
      (status === "all" || i.status === status) &&
      (!q || `${i.name} ${i.place} ${i.tagId} ${i.category}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <>
      <div className="mb-4 flex flex-col gap-2 lg:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, place or tag" className="pl-8" aria-label="Search" />
        </div>
        <FilterSelect label="Holder" value={holder} onChange={setHolder} options={[{ value: "all", label: "Any holder" }, { value: "store", label: "BRCA Store" }, { value: "club", label: "Clubs" }, { value: "hostel", label: "Hostels" }]} />
        <FilterSelect label="Condition" value={cond} onChange={setCond} options={[{ value: "all", label: "Any condition" }, ...CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABEL[c] }))]} />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, { value: "available", label: "Available" }, { value: "on_loan", label: "On loan" }, { value: "missing", label: "Missing" }, { value: "written_off", label: "Written off" }]} />
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Search} title="No matching items" />
      ) : (
        <Card className="py-0">
          <CardContent className="px-0">
            <ul className="divide-y">
              {list.map((i) => (
                <li key={i.id}>
                  <Link href={`/app/admin/inventory/${i.id}`} className={cn("flex items-center gap-3 p-3 hover:bg-muted/40 sm:px-4", i.status === "written_off" && "opacity-60")}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <span className="font-mono">{i.tagId}</span> · {label(i.holder)} · {i.place}
                      </p>
                    </div>
                    <span className="hidden text-sm tabular-nums text-muted-foreground md:inline">{inr(i.value)}</span>
                    <span className="hidden sm:inline-flex">
                      <ConditionBadge c={i.condition} />
                    </span>
                    <StatusBadge status={i.status} />
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}

const MARKS = [
  { mark: "present", icon: Check, label: "Present", on: "bg-emerald-600 text-white border-emerald-600" },
  { mark: "missing", icon: X, label: "Missing", on: "bg-red-600 text-white border-red-600" },
  { mark: "mismatch", icon: CircleHelp, label: "Mismatch", on: "bg-amber text-plum border-amber" },
] as const;

function StockCheckPanel({ items, checks }: { items: InventoryItem[]; checks: StockCheck[] }) {
  const start = useDemo((s) => s.startStockCheck);
  const mark = useDemo((s) => s.markStock);
  const complete = useDemo((s) => s.completeStockCheck);
  const users = useDemo((s) => s.users);
  const label = useHolderLabel();
  const [name, setName] = useState("Winter 2026");
  const [q, setQ] = useState("");
  const open = checks.find((c) => c.status === "in_progress");
  const last = [...checks].reverse().find((c) => c.status === "completed");
  const countable = useMemo(() => items.filter((i) => i.status !== "written_off" && i.status !== "on_loan"), [items]);

  if (!open) {
    const missing = last ? items.filter((i) => last.marks[i.id] === "missing") : [];
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Start a semester stock check</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">Walk the store and every holder&apos;s shelves. Tick each item off; anything not found is flagged and can be written off.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Stock check name" className="sm:max-w-xs" />
              <Button
                onClick={() => {
                  start(name.trim() || "Stock check");
                  toast.success("Stock check started", { description: `${countable.length} items to tick off. Items on loan are skipped.` });
                }}
              >
                <ClipboardCheck /> Start
              </Button>
            </div>
          </CardContent>
        </Card>
        {last && (
          <Card>
            <CardHeader>
              <CardTitle>Last check: {last.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                Started <DateIST iso={last.startedAt} mode="date" /> by {users.find((u) => u.id === last.startedBy)?.name}. {Object.keys(last.marks).length} items checked.
              </p>
              {missing.length === 0 ? (
                <p>Everything was found.</p>
              ) : (
                <ul className="space-y-1">
                  {missing.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <CircleAlert className="size-4 text-destructive" /> {i.name}
                      </span>
                      {i.status === "written_off" ? (
                        <StatusBadge status="written_off" />
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/app/admin/inventory/${i.id}`}>Write off…</Link>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  const done = countable.filter((i) => open.marks[i.id]).length;
  const flagged = Object.values(open.marks).filter((m) => m !== "present").length;
  const shown = countable.filter((i) => !q || `${i.name} ${i.place} ${i.tagId}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <Card className="mb-4">
        <CardContent className="space-y-3 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{open.label} stock check</p>
              <p className="text-xs text-muted-foreground">
                {done} of {countable.length} checked · {flagged} flagged · items on loan are skipped
              </p>
            </div>
            <Button
              onClick={() => {
                complete(open.id);
                toast.success("Stock check completed", { description: flagged ? `${flagged} item${flagged > 1 ? "s" : ""} flagged. Missing items can now be written off.` : "Everything accounted for." });
              }}
              disabled={done === 0}
            >
              Complete check
            </Button>
          </div>
          <Progress value={(done / Math.max(1, countable.length)) * 100} />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                for (const i of countable) if (!open.marks[i.id]) mark(open.id, i.id, "present");
              }}
            >
              Mark the rest present
            </Button>
          </div>
        </CardContent>
      </Card>
      <div className="relative mb-3">
        <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an item or scan its tag" className="pl-8" aria-label="Find item" />
      </div>
      <Card className="py-0">
        <CardContent className="px-0">
          <ul className="divide-y">
            {shown.map((i) => {
              const m = open.marks[i.id];
              return (
                <li key={i.id} className={cn("flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:px-4", m === "missing" && "bg-red-50/60 dark:bg-red-500/5", m === "mismatch" && "bg-amber/10")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">{i.tagId}</span> · {label(i.holder)} · {i.place}
                    </p>
                  </div>
                  <div className="flex gap-1.5" role="group" aria-label={`Mark ${i.name}`}>
                    {MARKS.map((x) => (
                      <button
                        key={x.mark}
                        type="button"
                        aria-pressed={m === x.mark}
                        onClick={() => mark(open.id, i.id, m === x.mark ? null : x.mark)}
                        className={cn("inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors", m === x.mark ? x.on : "hover:bg-muted")}
                      >
                        <x.icon className="size-3.5" /> {x.label}
                      </button>
                    ))}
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
