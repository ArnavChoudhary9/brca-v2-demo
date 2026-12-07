"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Banknote, CircleCheck, Hourglass, Lock, ShieldAlert, ShieldCheck, Store, UserRound, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { DateIST } from "@/components/shared/date-ist";
import { ClubChip } from "@/components/shared/club-chip";
import { StatusBadge } from "@/components/shared/status-badge";
import { BillTimeline } from "@/components/money/bill-timeline";
import { inr, maskAccount } from "@/lib/format";
import { fakeUtr } from "@/lib/hash";
import { releaseStage, type ReleaseStage } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useCurrentUser, useDemo } from "@/store";
import type { Bill } from "@/types";

export default function ReleasePage() {
  const { id } = useParams<{ id: string }>();
  const bill = useDemo((s) => s.bills.find((b) => b.id === id));
  return (
    <Guard action="release.initiate" what="Release payment">
      {!bill ? <Missing what="Bill" href="/app/finance/bills" back="bills to release" /> : <Body bill={bill} />}
    </Guard>
  );
}

const STEPS: { key: Exclude<ReleaseStage, "done">; label: string }[] = [
  { key: "initiate", label: "Initiate" },
  { key: "confirm", label: "Second person confirms" },
  { key: "utr", label: "Record UTR" },
];

function Body({ bill }: { bill: Bill }) {
  const stage = releaseStage(bill);
  const notReady = !["ready_for_release", "released"].includes(bill.status);
  const idx = stage === "done" ? 3 : STEPS.findIndex((s) => s.key === stage);
  return (
    <>
      <Link href="/app/finance/bills" className="text-sm text-muted-foreground hover:underline">
        ← Bills to release
      </Link>
      <PageHeader
        className="mt-2"
        eyebrow={bill.number}
        title={`Release ${inr(bill.amount)}`}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={bill.status} /> <ClubChip clubId={bill.clubId} /> {bill.title} ·{" "}
            <Link href={`/app/bills/${bill.id}`} className="underline">
              full bill
            </Link>
          </span>
        }
      />

      {notReady ? (
        <Alert>
          <Hourglass />
          <AlertTitle>Not ready for release</AlertTitle>
          <AlertDescription>This bill still needs approvals. Check its timeline on the bill page.</AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-3">
            <ol className="grid grid-cols-3 gap-2">
              {STEPS.map((s, i) => (
                <li key={s.key} className={cn("rounded-lg border p-2 text-center text-xs font-medium sm:text-sm", i < idx ? "border-emerald-500/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200" : i === idx ? "border-primary bg-primary/5 ring-1 ring-primary" : "text-muted-foreground")}>
                  <span className="block text-[10px] tracking-wide uppercase opacity-70">Step {i + 1}</span>
                  {s.label}
                </li>
              ))}
            </ol>
            <Payee bill={bill} />
            <StepCard bill={bill} stage={stage} />
          </div>
          <Card className="h-fit lg:col-span-2">
            <CardHeader>
              <CardTitle>Approvals</CardTitle>
            </CardHeader>
            <CardContent>
              <BillTimeline bill={bill} />
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

function Payee({ bill }: { bill: Bill }) {
  const vendor = bill.releaseMode === "vendor";
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4 pt-5">
        <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">{vendor ? <Store className="size-5" /> : <UserRound className="size-5" />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{vendor ? "Pay vendor directly" : "Reimburse the secretary"}</p>
          <p className="font-semibold">{bill.payee.name}</p>
          <p className="font-mono text-xs text-muted-foreground">
            <Lock className="mr-1 inline size-3" />
            {maskAccount(bill.payee.account)}
            {bill.payee.ifscOrUpi !== "UPI" ? ` · ${bill.payee.ifscOrUpi}` : " · UPI"}
          </p>
        </div>
        <p className="font-serif text-3xl font-semibold tabular-nums">{inr(bill.amount)}</p>
      </CardContent>
    </Card>
  );
}

function StepCard({ bill, stage }: { bill: Bill; stage: ReleaseStage }) {
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const initiate = useDemo((s) => s.initiateRelease);
  const confirm = useDemo((s) => s.confirmRelease);
  const recordUtr = useDemo((s) => s.recordUtr);
  const switchTo = useDemo((s) => s.setCurrentUser);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [utr, setUtr] = useState("");
  const name = (id?: string) => users.find((u) => u.id === id)?.name ?? id;
  const other = users.find((u) => u.role === "finance" && u.id !== bill.release?.initiatedBy);

  if (stage === "initiate")
    return (
      <Card>
        <CardHeader>
          <CardTitle>Step 1: initiate the release</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Check the payee against the invoice, then initiate. A second Finance officer has to confirm before any money moves.</p>
          <Button
            onClick={() => {
              initiate(bill.id);
              toast.success("Release initiated", { description: `${other?.name ?? "Another Finance officer"} has been asked to confirm.` });
            }}
          >
            <Banknote /> Initiate release
          </Button>
        </CardContent>
      </Card>
    );

  if (stage === "confirm")
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4" /> Step 2: second person confirms
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">
            Initiated by <span className="font-medium">{name(bill.release?.initiatedBy)}</span> <DateIST iso={bill.release!.initiatedAt} mode="relative" />.
          </p>
          {blocked && (
            <Alert variant="destructive">
              <ShieldAlert />
              <AlertTitle>Blocked by the two-person rule</AlertTitle>
              <AlertDescription>
                <p>{blocked}</p>
                {other && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 text-foreground"
                    onClick={() => {
                      switchTo(other.id);
                      setBlocked(null);
                      toast.info(`You are now ${other.name}`, { description: other.title });
                    }}
                  >
                    Switch to {other.name} to confirm
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
          <Button
            onClick={() => {
              const err = confirm(bill.id);
              if (err) {
                setBlocked(err);
                toast.error("You can't confirm your own release");
              } else toast.success("Release confirmed", { description: "Record the bank's UTR once the transfer goes through." });
            }}
          >
            <ShieldCheck /> Confirm release
          </Button>
          {user.id === bill.release?.initiatedBy && !blocked && <p className="text-xs text-muted-foreground">You initiated this one, so a different Finance officer should confirm.</p>}
        </CardContent>
      </Card>
    );

  if (stage === "utr")
    return (
      <Card>
        <CardHeader>
          <CardTitle>Step 3: record the UTR</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">
            Confirmed by <span className="font-medium">{name(bill.release?.confirmedBy)}</span> <DateIST iso={bill.release!.confirmedAt!} mode="relative" />. Make the transfer, then enter the bank&apos;s reference.
          </p>
          <div>
            <Label htmlFor="utr" className="mb-1.5 block">
              UTR number
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="utr" value={utr} onChange={(e) => setUtr(e.target.value.toUpperCase())} placeholder="12-digit bank reference" className="font-mono sm:max-w-xs" />
              <Button variant="ghost" size="sm" onClick={() => setUtr(fakeUtr(bill.id + Date.now()))}>
                Use a sample UTR
              </Button>
            </div>
          </div>
          <Button
            onClick={() => {
              if (!/^[A-Z0-9]{10,22}$/.test(utr)) {
                toast.error("Enter a valid UTR (10–22 letters or digits)");
                return;
              }
              recordUtr(bill.id, utr);
              toast.success("Payment released", { description: `${inr(bill.amount)} to ${bill.payee.name}. The secretary has been notified.` });
            }}
          >
            <CircleCheck /> Mark as released
          </Button>
        </CardContent>
      </Card>
    );

  return (
    <Card className="border-sky-500/50 bg-sky-50/60 dark:bg-sky-500/10">
      <CardContent className="flex items-center gap-3 pt-5">
        <CircleCheck className="size-8 text-sky-600" />
        <div>
          <p className="font-semibold">Released {bill.release?.releasedAt && <DateIST iso={bill.release.releasedAt} mode="relative" />}</p>
          <p className="text-sm text-muted-foreground">
            UTR <span className="font-mono">{bill.release?.utr}</span> · initiated by {name(bill.release?.initiatedBy)}, confirmed by {name(bill.release?.confirmedBy)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
