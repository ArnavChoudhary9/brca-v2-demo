"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { FileUp, Plus, Route, Save, Send, Sparkles, Store, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { FilterSelect } from "@/components/public/filter-select";
import { inr } from "@/lib/format";
import { budgetSummary, tierOf, tierText } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useCurrentUser, useDemo } from "@/store";
import type { BillInput } from "@/store/money";
import type { Bill, ReleaseMode, User } from "@/types";

export default function RaiseBillPage() {
  return (
    <Guard action="bill.raise" what="Raise a bill">
      <Suspense fallback={<PageSkeleton />}>
        <Loader />
      </Suspense>
    </Guard>
  );
}

function Loader() {
  const editId = useSearchParams().get("edit");
  const user = useCurrentUser();
  const bill = useDemo((s) => (editId ? s.bills.find((b) => b.id === editId) : undefined));
  const editable = bill && ["draft", "returned"].includes(bill.status) && bill.clubId === user.clubId;
  return <Form key={editable ? bill.id : "new"} user={user} bill={editable ? bill : undefined} />;
}

interface Row {
  desc: string;
  qty: string;
  unitPrice: string;
}

/** Ready-made examples for demo flows 8–10. */
const PRESETS: { label: string; title: string; mode: ReleaseMode; items: Row[]; vendor?: { name: string; account: string; ifsc: string } }[] = [
  {
    label: "₹18,000 vendor bill (tier 2)",
    title: "PA system & mics: Unplugged Night",
    mode: "vendor",
    items: [{ desc: "PA system rental (1 evening)", qty: "1", unitPrice: "14000" }, { desc: "Wireless mics", qty: "4", unitPrice: "1000" }],
    vendor: { name: "Delhi Sound & Light Co.", account: "50200012345678", ifsc: "HDFC0001234" },
  },
  {
    label: "₹3,200 reimbursement (tier 1)",
    title: "Cables & strings bought for rehearsals",
    mode: "reimbursement",
    items: [{ desc: "Guitar strings (sets)", qty: "4", unitPrice: "400" }, { desc: "Instrument cables", qty: "2", unitPrice: "800" }],
  },
  {
    label: "₹40,000 vendor bill (tier 3, FIC)",
    title: "Stage & lighting: Battle of Bands",
    mode: "vendor",
    items: [{ desc: "Stage (32×20 ft)", qty: "1", unitPrice: "28000" }, { desc: "Lighting rig", qty: "1", unitPrice: "12000" }],
    vendor: { name: "Shamiana Events, Munirka", account: "918020077712345", ifsc: "UTIB0000456" },
  },
];

function Form({ user, bill }: { user: User; bill?: Bill }) {
  const router = useRouter();
  const save = useDemo((s) => s.saveBill);
  const cfg = useDemo((s) => s.config);
  const budgets = useDemo((s) => s.budgets);
  const bills = useDemo((s) => s.bills);
  const competitions = useDemo((s) => s.competitions);
  const comps = useMemo(() => competitions.filter((c) => c.clubId === user.clubId && c.status !== "draft"), [competitions, user.clubId]);

  const [title, setTitle] = useState(bill?.title ?? "");
  const [compId, setCompId] = useState(bill?.compId ?? "none");
  const [mode, setMode] = useState<ReleaseMode>(bill?.releaseMode ?? "vendor");
  const [rows, setRows] = useState<Row[]>(bill?.items.map((i) => ({ desc: i.desc, qty: String(i.qty), unitPrice: String(i.unitPrice) })) ?? [{ desc: "", qty: "1", unitPrice: "" }]);
  const [vendor, setVendor] = useState({
    name: bill?.releaseMode === "vendor" ? bill.payee.name : "",
    account: bill?.releaseMode === "vendor" ? bill.payee.account : "",
    ifsc: bill?.releaseMode === "vendor" ? bill.payee.ifscOrUpi : "",
  });
  const [upi, setUpi] = useState(bill?.releaseMode === "reimbursement" ? bill.payee.account : `${user.kerberos ?? "me"}@okhdfc`);
  const [invoice, setInvoice] = useState(bill?.invoiceName ?? "");
  const [touched, setTouched] = useState(false);

  const items = rows.map((r) => ({ desc: r.desc.trim(), qty: Math.max(0, Math.floor(Number(r.qty) || 0)), unitPrice: Math.max(0, Math.round(Number(r.unitPrice) || 0)) }));
  const amount = items.reduce((t, i) => t + i.qty * i.unitPrice, 0);
  const remaining = budgetSummary(user.clubId ?? "", budgets, bills).remaining;

  const errors: string[] = [];
  if (!title.trim()) errors.push("Add a title");
  if (items.some((i) => !i.desc || i.qty < 1 || i.unitPrice < 1) || amount === 0) errors.push("Every item needs a description, quantity and price");
  if (mode === "vendor" && (!vendor.name.trim() || !vendor.account.trim() || !vendor.ifsc.trim())) errors.push("Add the vendor's name and bank details");
  if (mode === "reimbursement" && !upi.includes("@")) errors.push("Add your UPI ID");
  if (!invoice) errors.push(mode === "vendor" ? "Attach the invoice" : "Attach your receipt");

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setTitle(p.title);
    setMode(p.mode);
    setRows(p.items);
    if (p.vendor) setVendor({ name: p.vendor.name, account: p.vendor.account, ifsc: p.vendor.ifsc });
    setInvoice(p.mode === "vendor" ? "vendor-invoice.pdf" : "receipt-photo.jpg");
    toast.info("Example filled in", { description: "Change anything you like before submitting." });
  };

  const submit = (send: boolean) => {
    setTouched(true);
    if (send && errors.length) {
      toast.error(errors[0]);
      return;
    }
    if (!send && !title.trim()) {
      toast.error("Add a title to save a draft");
      return;
    }
    const input: BillInput = {
      title: title.trim(),
      compId: compId === "none" ? undefined : compId,
      items: items.filter((i) => i.desc),
      invoiceName: invoice || undefined,
      releaseMode: mode,
      payee: mode === "vendor" ? { name: vendor.name.trim(), account: vendor.account.trim(), ifscOrUpi: vendor.ifsc.trim().toUpperCase() } : { name: user.name, account: upi.trim(), ifscOrUpi: "UPI" },
    };
    const id = save(input, send, bill?.id);
    toast.success(send ? "Bill submitted" : "Draft saved", { description: send ? `Route: ${tierText(amount, cfg)}` : "Only you can see it until you submit." });
    router.push(`/app/bills/${id}`);
  };

  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <>
      <Link href="/app/budget" className="text-sm text-muted-foreground hover:underline">
        ← Budget & bills
      </Link>
      <PageHeader
        className="mt-2"
        title={bill ? `Edit ${bill.number}` : "Raise a bill"}
        description="Pay a vendor directly, or claim back money you already spent. The amount decides who has to approve it."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Sparkles /> Fill a demo example
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {PRESETS.map((p) => (
                <DropdownMenuItem key={p.label} onClick={() => applyPreset(p)}>
                  {p.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>What it&apos;s for</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="title" className="mb-1.5 block">
                  Title
                </Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Sound system rental: Solo Vocals" aria-invalid={touched && !title.trim()} />
              </div>
              <div className="sm:col-span-2">
                <Label className="mb-1.5 block">Competition or event (optional)</Label>
                <FilterSelect label="Competition" value={compId} onChange={setCompId} className="w-full" options={[{ value: "none", label: "Not linked to a competition" }, ...comps.map((c) => ({ value: c.id, label: c.name }))]} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_5rem_8rem_auto] sm:border-0 sm:p-0">
                  <Input aria-label="Description" placeholder="Description" value={r.desc} onChange={(e) => setRow(i, { desc: e.target.value })} className="col-span-2 sm:col-span-1" />
                  <Input aria-label="Quantity" type="number" min={1} value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} />
                  <Input aria-label="Unit price (₹)" type="number" min={0} placeholder="₹ each" value={r.unitPrice} onChange={(e) => setRow(i, { unitPrice: e.target.value })} />
                  <Button variant="ghost" size="icon" aria-label="Remove item" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto">
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, { desc: "", qty: "1", unitPrice: "" }])}>
                  <Plus /> Add item
                </Button>
                <p className="text-sm">
                  Total <span className="ml-1 font-serif text-2xl font-semibold tabular-nums">{inr(amount)}</span>
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Who gets paid</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Release mode">
                {([
                  ["vendor", Store, "Direct to vendor", "Finance pays the vendor's bank account."],
                  ["reimbursement", UserRound, "Reimburse me", "You already paid; Finance pays you back."],
                ] as const).map(([m, I, label, hint]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className={cn("flex gap-3 rounded-xl border p-3 text-left transition-colors", mode === m ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50")}
                  >
                    <I className="mt-0.5 size-5 shrink-0 text-bronze" />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className="block text-xs text-muted-foreground">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
              {mode === "vendor" ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <Label htmlFor="vname" className="mb-1.5 block">
                      Vendor name
                    </Label>
                    <Input id="vname" value={vendor.name} onChange={(e) => setVendor({ ...vendor, name: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="vacc" className="mb-1.5 block">
                      Account number
                    </Label>
                    <Input id="vacc" inputMode="numeric" value={vendor.account} onChange={(e) => setVendor({ ...vendor, account: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="vifsc" className="mb-1.5 block">
                      IFSC
                    </Label>
                    <Input id="vifsc" value={vendor.ifsc} onChange={(e) => setVendor({ ...vendor, ifsc: e.target.value })} />
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="mb-1.5 block">Payee</Label>
                    <Input value={user.name} disabled />
                  </div>
                  <div>
                    <Label htmlFor="upi" className="mb-1.5 block">
                      Your UPI ID
                    </Label>
                    <Input id="upi" value={upi} onChange={(e) => setUpi(e.target.value)} />
                  </div>
                </div>
              )}
              <div>
                <Label htmlFor="invoice" className="mb-1.5 block">
                  {mode === "vendor" ? "Invoice" : "Receipt (proof you paid)"}
                </Label>
                <label htmlFor="invoice" className={cn("flex cursor-pointer items-center gap-3 rounded-xl border border-dashed p-3 text-sm hover:bg-muted/40", touched && !invoice && "border-destructive")}>
                  <FileUp className="size-5 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{invoice || "Choose a PDF or photo (not uploaded anywhere in this demo)"}</span>
                </label>
                <input id="invoice" type="file" accept=".pdf,image/*" className="sr-only" onChange={(e) => setInvoice(e.target.files?.[0]?.name ?? "")} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Route className="size-4" /> Approval route
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                <span className="font-serif text-2xl font-semibold tabular-nums">{inr(amount)}</span> · tier {tierOf(amount, cfg)}
              </p>
              <ol className="space-y-1.5">
                {tierText(amount, cfg)
                  .split(" → ")
                  .concat(["Finance release (two people)"])
                  .map((s, i) => (
                    <li key={s} className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[11px] font-semibold">{i + 1}</span>
                      {s}
                    </li>
                  ))}
              </ol>
              <p className="text-xs text-muted-foreground">
                Up to {inr(cfg.billTiers.tier1Max)}: GSec or DGSec. Up to {inr(cfg.billTiers.tier2Max)}: plus a Finance check. Above that: FIC signs off too.
              </p>
              <p className={cn("rounded-lg p-2 text-xs", amount > remaining ? "bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-200" : "bg-muted/60")}>
                Budget left: {inr(remaining)}
                {amount > remaining && " — this bill is more than what's left. You can still submit; leadership will see it."}
              </p>
              {touched && errors.length > 0 && (
                <ul className="list-inside list-disc text-xs text-destructive">
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button onClick={() => submit(true)}>
                  <Send /> Submit for approval
                </Button>
                <Button variant="outline" onClick={() => submit(false)}>
                  <Save /> Save draft
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
