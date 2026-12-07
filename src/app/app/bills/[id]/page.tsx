"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Banknote, Check, CornerUpLeft, FileText, Info, MessageSquare, Pencil, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { DateIST } from "@/components/shared/date-ist";
import { ClubChip } from "@/components/shared/club-chip";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { BillTimeline } from "@/components/money/bill-timeline";
import { ModeBadge, useBillStage } from "@/components/money/bill-row";
import { inr, maskAccount } from "@/lib/format";
import { nextStep, STEP_LABEL, tierOf, tierText, waitingOn } from "@/lib/money";
import { useCurrentUser, useDemo } from "@/store";
import type { Bill, User } from "@/types";

export default function BillPage() {
  const { id } = useParams<{ id: string }>();
  const bill = useDemo((s) => s.bills.find((b) => b.id === id));
  if (!bill) return <Missing what="Bill" href="/app" back="your dashboard" />;
  return (
    <Guard action="bill.view" resource={{ clubId: bill.clubId, ownerId: bill.raisedBy }} what="Bill">
      <Body bill={bill} />
    </Guard>
  );
}

function Body({ bill }: { bill: Bill }) {
  const user = useCurrentUser();
  const cfg = useDemo((s) => s.config);
  const users = useDemo((s) => s.users);
  const comp = useDemo((s) => s.competitions.find((c) => c.id === bill.compId));
  const stage = useBillStage(bill);
  const raiser = users.find((u) => u.id === bill.raisedBy);
  const back = user.role === "club_secy" ? ["/app/budget", "Budget & bills"] : user.role === "finance" && bill.status === "ready_for_release" ? ["/app/finance/bills", "Bills to release"] : ["/app/approvals", "Approvals"];

  return (
    <>
      <Link href={back[0]} className="text-sm text-muted-foreground hover:underline">
        ← {back[1]}
      </Link>
      <PageHeader
        className="mt-2"
        eyebrow={bill.number}
        title={bill.title}
        description={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={bill.status} />
            <ClubChip clubId={bill.clubId} />
            <ModeBadge mode={bill.releaseMode} />
            <ToneBadge tone="plum">
              Tier {tierOf(bill.amount, cfg)}: {tierText(bill.amount, cfg)}
            </ToneBadge>
          </span>
        }
        actions={<p className="font-serif text-3xl font-semibold tabular-nums">{inr(bill.amount)}</p>}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <ActionPanel bill={bill} user={user} stage={stage} />

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Each</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bill.items.map((i, k) => (
                    <TableRow key={k}>
                      <TableCell className="whitespace-normal">{i.desc}</TableCell>
                      <TableCell className="text-right tabular-nums">{i.qty}</TableCell>
                      <TableCell className="text-right tabular-nums">{inr(i.unitPrice)}</TableCell>
                      <TableCell className="text-right tabular-nums">{inr(i.qty * i.unitPrice)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3}>Total</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{inr(bill.amount)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Raised by</dt>
                  <dd className="font-medium">
                    {raiser?.name} · {raiser?.title}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Competition</dt>
                  <dd className="font-medium">{comp ? <Link href={`/competitions/${comp.id}`} className="hover:underline">{comp.name}</Link> : "Not linked"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{bill.releaseMode === "vendor" ? "Vendor" : "Reimburse to"}</dt>
                  <dd className="font-medium">{bill.payee.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{bill.payee.ifscOrUpi === "UPI" ? "UPI" : "Bank account"}</dt>
                  <dd className="font-mono text-xs">
                    {maskAccount(bill.payee.account)}
                    {bill.payee.ifscOrUpi !== "UPI" && ` · ${bill.payee.ifscOrUpi}`}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">{bill.releaseMode === "vendor" ? "Invoice" : "Receipt"}</dt>
                  <dd>
                    {bill.invoiceName ? (
                      <button type="button" onClick={() => toast.info("Preview isn't available in the demo", { description: bill.invoiceName })} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                        <FileText className="size-3.5" /> {bill.invoiceName}
                      </button>
                    ) : (
                      <span className="text-muted-foreground">None attached</span>
                    )}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Comments bill={bill} />
        </div>

        <Card className="h-fit lg:col-span-2">
          <CardHeader>
            <CardTitle>Approval timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <BillTimeline bill={bill} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

const MIN = 10;

function ActionPanel({ bill, user, stage }: { bill: Bill; user: User; stage: string }) {
  const cfg = useDemo((s) => s.config);
  const decide = useDemo((s) => s.decideBill);
  const saveBill = useDemo((s) => s.saveBill);
  const [mode, setMode] = useState<null | "reject" | "return">(null);
  const [note, setNote] = useState("");
  const step = nextStep(bill, cfg);
  const mine = waitingOn(bill, user.role, cfg);
  const owner = user.role === "club_secy" && user.clubId === bill.clubId;

  if (mine && step) {
    const act = (action: "approve" | "reject" | "return") => {
      if (action !== "approve" && note.trim().length < MIN) {
        toast.error(`Add a reason (at least ${MIN} characters)`);
        return;
      }
      decide(bill.id, action, note.trim() || undefined);
      const next = action === "approve" ? nextStep({ ...bill, approvals: [...bill.approvals, { step, byUserId: user.id, role: user.role, action, at: "" }] }, cfg) : null;
      toast.success(action === "approve" ? "Approved" : action === "reject" ? "Bill rejected" : "Returned to the secretary", {
        description: action === "approve" ? (next ? `Next: ${STEP_LABEL[next]}.` : "Ready for Finance to release.") : "The secretary has been notified.",
      });
      setMode(null);
      setNote("");
    };
    return (
      <Card className="border-amber/70 bg-amber/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">Your step: {STEP_LABEL[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {step === "finance_check" && (
            <ul className="space-y-1 text-sm">
              {["Invoice or receipt attached", "Payee details match the invoice", "Amount within the club's budget"].map((c) => (
                <li key={c} className="flex items-center gap-2">
                  <Check className="size-4 text-emerald-600" /> {c}
                </li>
              ))}
            </ul>
          )}
          {step === "fic" && <p className="text-sm text-muted-foreground">Bills above {inr(cfg.billTiers.tier2Max)} need the Faculty-in-Charge&apos;s sign-off after GSec and Finance.</p>}
          <div>
            <Label htmlFor="note" className="mb-1.5 block">
              {mode === "reject" ? "Why reject it?" : mode === "return" ? "What should the secretary change?" : "Note (optional)"}
            </Label>
            <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            {!mode ? (
              <>
                <Button onClick={() => act("approve")} className="bg-emerald-600 text-white hover:bg-emerald-700">
                  <Check /> Approve
                </Button>
                <Button variant="outline" onClick={() => setMode("return")}>
                  <CornerUpLeft /> Return for changes
                </Button>
                <Button variant="outline" className="text-destructive" onClick={() => setMode("reject")}>
                  <X /> Reject
                </Button>
              </>
            ) : (
              <>
                <Button variant={mode === "reject" ? "destructive" : "default"} onClick={() => act(mode)}>
                  {mode === "reject" ? "Reject bill" : "Return to secretary"}
                </Button>
                <Button variant="ghost" onClick={() => setMode(null)}>
                  Back
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (owner && (bill.status === "draft" || bill.status === "returned")) {
    const last = bill.approvals.at(-1);
    return (
      <Card className="border-amber/70">
        <CardContent className="space-y-3 pt-5">
          {bill.status === "returned" && last?.note && (
            <p className="rounded-md bg-muted/70 px-2 py-1.5 text-sm">
              <span className="font-medium">{STEP_LABEL[last.step]}:</span> “{last.note}”
            </p>
          )}
          <p className="text-sm text-muted-foreground">{bill.status === "draft" ? "This bill is a draft. Only your club can see it." : "Make the changes asked for, then submit again. Approvals start over."}</p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant={bill.status === "returned" ? "default" : "outline"}>
              <Link href={`/app/bills/new?edit=${bill.id}`}>
                <Pencil /> Edit
              </Link>
            </Button>
            {bill.status === "draft" && (
              <Button
                onClick={() => {
                  saveBill({ title: bill.title, compId: bill.compId, items: bill.items, invoiceName: bill.invoiceName, releaseMode: bill.releaseMode, payee: bill.payee }, true, bill.id);
                  toast.success("Bill submitted", { description: `Route: ${tierText(bill.amount, cfg)}` });
                }}
              >
                <Send /> Submit for approval
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (user.role === "finance" && bill.status === "ready_for_release") {
    return (
      <Card className="border-emerald-500/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <p className="text-sm">{stage}</p>
          <Button asChild>
            <Link href={`/app/finance/release/${bill.id}`}>
              <Banknote /> Open release
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <p className="flex items-center gap-2 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
      <Info className="size-4 shrink-0" /> {stage}
      {bill.status === "rejected" && bill.approvals.at(-1)?.note && <>: “{bill.approvals.at(-1)!.note}”</>}
    </p>
  );
}

function Comments({ bill }: { bill: Bill }) {
  const users = useDemo((s) => s.users);
  const comment = useDemo((s) => s.commentBill);
  const [text, setText] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="size-4" /> Comments
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {bill.comments.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
        <ul className="space-y-3">
          {bill.comments.map((c, i) => {
            const u = users.find((x) => x.id === c.byUserId);
            return (
              <li key={i} className="flex gap-3">
                <UserAvatar name={u?.name ?? "?"} role={u?.role ?? "public"} />
                <div className="min-w-0 text-sm">
                  <p>
                    <span className="font-medium">{u?.name}</span>{" "}
                    <span className="text-xs text-muted-foreground">
                      <DateIST iso={c.at} mode="relative" />
                    </span>
                  </p>
                  <p>{c.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex gap-2">
          <Textarea rows={1} placeholder="Add a comment" value={text} onChange={(e) => setText(e.target.value)} className="min-h-9" />
          <Button
            variant="outline"
            disabled={!text.trim()}
            onClick={() => {
              comment(bill.id, text.trim());
              setText("");
            }}
          >
            Post
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
