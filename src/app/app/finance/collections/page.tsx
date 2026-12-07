"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { DateIST } from "@/components/shared/date-ist";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/public/filter-select";
import { downloadCsv } from "@/lib/csv";
import { fmtDateTime, inr } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";
import type { Payment } from "@/types";

export default function CollectionsPage() {
  return (
    <Guard action="collections.view" what="Class collections">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: payments, isLoading } = useDemoQuery(["payments"], (s) => s.payments);
  const classes = useDemo((s) => s.paidClasses);
  const user = useCurrentUser();
  const [cls, setCls] = useState("all");
  const [status, setStatus] = useState("all");
  const [refund, setRefund] = useState<Payment | null>(null);
  const title = (id: string) => classes.find((c) => c.id === id)?.title ?? id;

  const list = useMemo(
    () => [...payments].filter((p) => (cls === "all" || p.classId === cls) && (status === "all" || p.status === status)).sort((a, b) => b.at.localeCompare(a.at)),
    [payments, cls, status],
  );
  const captured = payments.filter((p) => p.status === "captured");
  const perClass = classes.map((c) => {
    const ps = payments.filter((p) => p.classId === c.id);
    const ok = ps.filter((p) => p.status === "captured");
    return { c, count: ok.length, total: ok.reduce((t, p) => t + p.amount, 0), refunded: ps.length - ok.length };
  });

  if (isLoading) return <PageSkeleton />;

  const tiles = [
    { label: "Collected", value: inr(captured.reduce((t, p) => t + p.amount, 0)), hint: `${captured.length} payments` },
    { label: "Refunded", value: inr(payments.filter((p) => p.status === "refunded").reduce((t, p) => t + p.amount, 0)), hint: `${payments.length - captured.length} refunds` },
    { label: "UPI share", value: `${Math.round((captured.filter((p) => p.method === "upi").length / Math.max(1, captured.length)) * 100)}%`, hint: "of captured payments" },
  ];

  const exportCsv = () => {
    downloadCsv("brca-class-collections.csv", [
      ["Receipt", "Payment ID", "Class", "Payer", "Email", "Amount", "Method", "Status", "Paid at (IST)"],
      ...list.map((p) => [p.id, p.razorpayId, title(p.classId), p.payerName, p.payerEmail, p.amount, p.method.toUpperCase(), p.status, fmtDateTime(p.at)]),
    ]);
    toast.success("CSV downloaded", { description: `${list.length} payments` });
  };

  return (
    <>
      <PageHeader
        title="Class collections"
        description="Money coming in from paid classes. Kept separate from club budgets and bills."
        actions={
          <Button variant="outline" onClick={exportCsv}>
            <Download /> Export CSV
          </Button>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label}>
            <CardContent className="pt-5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t.label}</p>
              <p className="mt-2 font-serif text-3xl font-semibold tabular-nums">{t.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="h-fit min-w-0">
          <CardHeader>
            <CardTitle>By class</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {perClass.map(({ c, count, total, refunded }) => (
                <li key={c.id} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {count} paid{refunded ? ` · ${refunded} refunded` : ""} · {c.seats - count} seats left
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{inr(total)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="min-w-0 xl:col-span-2">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <FilterSelect label="Class" value={cls} onChange={setCls} options={[{ value: "all", label: "All classes" }, ...classes.map((c) => ({ value: c.id, label: c.title }))]} className="w-full sm:w-56" />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, { value: "captured", label: "Captured" }, { value: "refunded", label: "Refunded" }]} />
          </div>
          {list.length === 0 ? (
            <EmptyState title="No payments match" />
          ) : (
            <Card className="py-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payer</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Paid</TableHead>
                      {user.role === "finance" && <TableHead />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {list.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <p className="font-medium">{p.payerName}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {p.id} · {p.method.toUpperCase()}
                          </p>
                        </TableCell>
                        <TableCell className="max-w-48 truncate">{title(p.classId)}</TableCell>
                        <TableCell className="text-right tabular-nums">{inr(p.amount)}</TableCell>
                        <TableCell>
                          <StatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                          <DateIST iso={p.at} mode="date" />
                        </TableCell>
                        {user.role === "finance" && (
                          <TableCell className="text-right">
                            {p.status === "captured" && (
                              <Button size="sm" variant="ghost" onClick={() => setRefund(p)}>
                                <Undo2 /> Refund
                              </Button>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
        </div>
      </div>
      <RefundDialog p={refund} onClose={() => setRefund(null)} title={refund ? title(refund.classId) : ""} />
    </>
  );
}

function RefundDialog({ p, onClose, title }: { p: Payment | null; onClose: () => void; title: string }) {
  const refund = useDemo((s) => s.refundPayment);
  return (
    <Dialog open={!!p} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund {p && inr(p.amount)}?</DialogTitle>
          <DialogDescription>
            {p?.payerName} loses their seat in {title}. The payer is notified.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (!p) return;
              refund(p.id);
              toast.success("Refund issued", { description: `${inr(p.amount)} to ${p.payerName}` });
              onClose();
            }}
          >
            <Undo2 /> Refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
