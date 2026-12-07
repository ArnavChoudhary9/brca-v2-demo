"use client";

import { useState } from "react";
import { toast } from "sonner";
import { RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { MfaBanner } from "@/components/shared/mfa";
import { inr } from "@/lib/format";
import { useDemo } from "@/store";
import type { Config } from "@/types";

export default function ConfigPage() {
  return (
    <Guard action="config.edit" what="Config">
      <Body />
    </Guard>
  );
}

type Form = Record<string, string>;
const toForm = (c: Config): Form => ({
  tier1Max: String(c.billTiers.tier1Max),
  tier2Max: String(c.billTiers.tier2Max),
  reallocationDays: String(c.reallocationDays),
  first: String(c.shareTable.first),
  second: String(c.shareTable.second),
  third: String(c.shareTable.third),
  fourth: String(c.shareTable.fourth),
  participation: String(c.shareTable.participation),
  remindHours: String(c.escalation.remindHours),
  escalateHours: String(c.escalation.escalateHours),
});

function Body() {
  const cfg = useDemo((s) => s.config);
  const update = useDemo((s) => s.updateConfig);
  const [f, setF] = useState<Form>(() => toForm(cfg));
  const n = (k: string) => Number(f[k]);
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(cfg));

  const errors: string[] = [];
  if (!(n("tier1Max") > 0) || !(n("tier2Max") > n("tier1Max"))) errors.push("Tier 2 limit must be above tier 1, and both above zero.");
  const shares = ["first", "second", "third", "fourth", "participation"].map(n);
  if (shares.some((x) => !(x >= 0 && x <= 100)) || shares.some((x, i) => i > 0 && x > shares[i - 1])) errors.push("Shares must be 0–100% and never go up from 1st down to participation.");
  if (!(n("reallocationDays") >= 1)) errors.push("Reallocation window must be at least 1 day.");
  if (!(n("remindHours") > 0) || !(n("escalateHours") > n("remindHours"))) errors.push("Escalation must come after the reminder.");

  const save = () => {
    if (errors.length) return toast.error(errors[0]);
    update({
      billTiers: { tier1Max: n("tier1Max"), tier2Max: n("tier2Max") },
      reallocationDays: n("reallocationDays"),
      shareTable: { first: n("first"), second: n("second"), third: n("third"), fourth: n("fourth"), participation: n("participation") },
      escalation: { remindHours: n("remindHours"), escalateHours: n("escalateHours") },
    });
    toast.success("Settings saved", { description: "Logged in the audit trail with before and after values." });
  };

  const field = (k: string, label: string, suffix?: string) => (
    <div>
      <Label htmlFor={k} className="mb-1.5 block">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <Input id={k} type="number" min={0} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="tabular-nums" />
        {suffix && <span className="shrink-0 text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Config"
        description="Portal-wide settings. Changes apply immediately and are audited."
        actions={
          <>
            <Button variant="ghost" onClick={() => setF(toForm(cfg))} disabled={!dirty}>
              <RotateCcw /> Discard
            </Button>
            <Button onClick={save} disabled={!dirty}>
              <Save /> Save changes
            </Button>
          </>
        }
      />
      <MfaBanner />
      {errors.length > 0 && (
        <ul className="mb-4 space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bill approval tiers</CardTitle>
            <CardDescription>Who must approve a bill, by amount.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {field("tier1Max", "Tier 1 up to", "₹")}
              {field("tier2Max", "Tier 2 up to", "₹")}
            </div>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>Up to {inr(n("tier1Max") || 0)}: GSec or DGSec</li>
              <li>
                {inr((n("tier1Max") || 0) + 1)} – {inr(n("tier2Max") || 0)}: + Finance check
              </li>
              <li>Above {inr(n("tier2Max") || 0)}: + FIC</li>
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Position scoring</CardTitle>
            <CardDescription>Share of a competition&apos;s points for each place.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {field("first", "1st", "%")}
            {field("second", "2nd", "%")}
            {field("third", "3rd", "%")}
            {field("fourth", "4th", "%")}
            {field("participation", "Particip.", "%")}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reallocation</CardTitle>
            <CardDescription>After a cancellation, the default proportional split applies after this many days.</CardDescription>
          </CardHeader>
          <CardContent className="max-w-48">{field("reallocationDays", "Default window", "days")}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Approval reminders</CardTitle>
            <CardDescription>Unanswered submissions get a reminder, then escalate to GSec.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {field("remindHours", "Remind after", "hours")}
            {field("escalateHours", "Escalate after", "hours")}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
