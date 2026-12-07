"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CircleCheck, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Missing } from "@/components/shared/missing";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { fmtDateTime, inr } from "@/lib/format";
import { useCurrentUser, useDemo } from "@/store";

export default function SuccessPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Receipt />
    </Suspense>
  );
}

function Receipt() {
  const id = useSearchParams().get("receipt");
  const user = useCurrentUser();
  const payment = useDemo((s) => s.payments.find((p) => p.id === id));
  const cls = useDemo((s) => s.paidClasses.find((c) => c.id === payment?.classId));
  if (!payment || !cls) return <Missing what="Receipt" href="/classes" back="all classes" />;

  const rows: [string, React.ReactNode][] = [
    ["Receipt", <span key="r" className="font-mono">{payment.id}</span>],
    ["Payment ID", <span key="p" className="font-mono">{payment.razorpayId}</span>],
    ["Class", cls.title],
    ["Paid by", `${payment.payerName} · ${payment.payerEmail}`],
    ["Method", payment.method === "upi" ? "UPI" : "Card"],
    ["Date", fmtDateTime(payment.at)],
    ["Status", <StatusBadge key="s" status={payment.status} />],
  ];

  return (
    <div className="mx-auto max-w-lg py-4">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
          <CircleCheck className="size-8" />
        </span>
        <h1 className="font-serif text-3xl font-semibold">{payment.status === "refunded" ? "Payment refunded" : "You're enrolled!"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {cls.title} starts on {new Date(cls.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })} · {cls.venue}
        </p>
      </div>
      <Card>
        <CardContent className="pt-5">
          <dl className="divide-y text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 text-right font-medium break-all">{v}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 pt-3">
              <dt className="font-semibold">Amount paid</dt>
              <dd className="font-serif text-2xl font-semibold tabular-nums">{inr(payment.amount)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
        <Button variant="outline" onClick={() => window.print()}>
          <Printer /> Print receipt
        </Button>
        {user.id === payment.userId && (
          <Button asChild>
            <Link href="/me">See it in my profile</Link>
          </Button>
        )}
        <Button asChild variant="ghost">
          <Link href="/classes">More classes</Link>
        </Button>
      </div>
    </div>
  );
}
