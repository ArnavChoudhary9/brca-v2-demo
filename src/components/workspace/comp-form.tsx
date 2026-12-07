"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Info, Save, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FilterSelect } from "@/components/public/filter-select";
import { Markdown } from "@/components/shared/markdown";
import { DiffView } from "@/components/approvals/diff-view";
import { ist } from "@/lib/clock";
import { istInput, weight } from "@/lib/format";
import { changedFields, clubWeights, compEditRows, makeRoom, maxNewWeight, weightRows } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { CompInput } from "@/store/workflow";
import type { Competition, ScoringMethod } from "@/types";

const RULES_TEMPLATE = `### Rules

1. Each hostel may send **one** entry.
2. Report to the venue 30 minutes before the start.
3. The judges' decision is final.
`;

interface Props {
  clubId: string;
  /** Existing comp when editing (public comps: weight is read-only). */
  comp?: Competition;
}

export function CompForm({ clubId, comp }: Props) {
  const router = useRouter();
  const competitions = useDemo((s) => s.competitions);
  const save = useDemo((s) => s.saveCompetition);
  const isPublicEdit = !!comp && comp.status !== "draft";
  const start = comp ? istInput(comp.startsAt) : { date: "", time: "18:00" };
  const end = comp ? istInput(comp.endsAt) : { date: "", time: "21:00" };

  const [f, setF] = useState({
    name: comp?.name ?? "",
    description: comp?.description ?? "",
    venue: comp?.venue ?? "",
    date: start.date,
    startTime: start.time,
    endTime: end.time,
    scoringMethod: (comp?.scoringMethod ?? "normalised") as ScoringMethod,
    weight: comp ? String(comp.weight100 / 100) : "10",
    eligibility: comp?.eligibility ?? "Open to all hostel residents. One entry per hostel.",
    onlineEntry: comp?.onlineEntry ?? false,
    rules: comp?.rules ?? RULES_TEMPLATE,
  });
  const [touched, setTouched] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const max = useMemo(() => maxNewWeight(competitions.filter((c) => c.id !== comp?.id), clubId), [competitions, clubId, comp?.id]);
  const w100 = Math.round(Number(f.weight) * 100);
  const input: CompInput = {
    name: f.name.trim(),
    description: f.description.trim(),
    rules: f.rules,
    eligibility: f.eligibility.trim(),
    venue: f.venue.trim(),
    startsAt: f.date ? ist(f.date, f.startTime) : "",
    endsAt: f.date ? ist(f.date, f.endTime) : "",
    scoringMethod: f.scoringMethod,
    weight100: isPublicEdit ? comp!.weight100 : w100,
    onlineEntry: f.onlineEntry,
  };

  const errors: Partial<Record<string, string>> = {};
  if (input.name.length < 3) errors.name = "Give the competition a name (3+ characters).";
  if (!input.venue) errors.venue = "Where is it held?";
  if (!f.date) errors.date = "Pick a date.";
  if (f.date && f.endTime <= f.startTime) errors.endTime = "Must end after it starts.";
  if (!isPublicEdit && (!Number.isFinite(w100) || w100 < 100 || w100 > max)) errors.weight = `Between 1 and ${weight(max)} points (held events keep their points).`;
  const valid = Object.keys(errors).length === 0;

  // Preview what approval would do
  const preview = (() => {
    if (isPublicEdit) return compEditRows(comp!, changedFields(comp!, { ...input, weight100: comp!.weight100 }));
    if (!Number.isFinite(w100) || w100 <= 0) return [];
    const id = comp?.id ?? "__new";
    const base = competitions.filter((c) => c.id !== id);
    const after = makeRoom(base, clubId, id, Math.min(w100, max));
    const name = (x: string) => (x === id ? input.name || "New competition" : competitions.find((c) => c.id === x)?.name ?? x);
    return weightRows(clubWeights(base, clubId), after, name);
  })();

  const submit = (send: boolean) => {
    setTouched(true);
    if (!valid) {
      toast.error("Check the highlighted fields");
      return;
    }
    if (isPublicEdit && preview.length === 0) {
      toast.info("Nothing changed", { description: "Edit a field before submitting." });
      return;
    }
    save(clubId, input, send, comp?.id);
    toast.success(send ? "Submitted for approval" : "Draft saved", {
      description: send ? "GSec and DGSec have been notified. It goes public once approved." : "Only you can see it. Submit when ready.",
    });
    router.push("/app/submissions");
  };

  const err = (k: string) => touched && errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 space-y-6 lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Name" htmlFor="name">
              <Input id="name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Unplugged Night" aria-invalid={touched && !!errors.name} />
              {err("name")}
            </Field>
            <Field label="Short description" htmlFor="desc">
              <Input id="desc" value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="One line shown on cards" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Date" htmlFor="date">
                <Input id="date" type="date" value={f.date} onChange={(e) => set("date", e.target.value)} aria-invalid={touched && !!errors.date} />
                {err("date")}
              </Field>
              <Field label="Starts (IST)" htmlFor="st">
                <Input id="st" type="time" value={f.startTime} onChange={(e) => set("startTime", e.target.value)} />
              </Field>
              <Field label="Ends (IST)" htmlFor="et">
                <Input id="et" type="time" value={f.endTime} onChange={(e) => set("endTime", e.target.value)} aria-invalid={touched && !!errors.endTime} />
                {err("endTime")}
              </Field>
            </div>
            <Field label="Venue" htmlFor="venue">
              <Input id="venue" value={f.venue} onChange={(e) => set("venue", e.target.value)} placeholder="e.g. SAC Lawns" aria-invalid={touched && !!errors.venue} />
              {err("venue")}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Scoring method">
                <FilterSelect
                  label="Scoring method"
                  value={f.scoringMethod}
                  onChange={(v) => set("scoringMethod", v as ScoringMethod)}
                  options={[
                    { value: "normalised", label: "Normalised score" },
                    { value: "positions", label: "By position (1st–4th)" },
                  ]}
                  className="w-full"
                />
              </Field>
              <Field label="Points (out of the club's 100)" htmlFor="weight">
                <Input id="weight" type="number" min={1} max={max / 100} step={0.5} value={f.weight} onChange={(e) => set("weight", e.target.value)} disabled={isPublicEdit} aria-invalid={touched && !!errors.weight} />
                {isPublicEdit ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Change points in{" "}
                    <Link href="/app/allocation" className="underline">
                      Allocation
                    </Link>
                    .
                  </p>
                ) : (
                  err("weight") || <p className="mt-1 text-xs text-muted-foreground">Up to {weight(max)}. Events not yet held scale down to make room.</p>
                )}
              </Field>
            </div>
            <Field label="Eligibility" htmlFor="elig">
              <Input id="elig" value={f.eligibility} onChange={(e) => set("eligibility", e.target.value)} />
            </Field>
            <label className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <span>
                <span className="block text-sm font-medium">Online entry</span>
                <span className="block text-xs text-muted-foreground">Hostel secretaries register teams in the portal.</span>
              </span>
              <Switch checked={f.onlineEntry} onCheckedChange={(v) => set("onlineEntry", v)} />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rules</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="write">
              <TabsList>
                <TabsTrigger value="write">Write</TabsTrigger>
                <TabsTrigger value="preview">Preview</TabsTrigger>
              </TabsList>
              <TabsContent value="write" className="mt-3">
                <Textarea value={f.rules} onChange={(e) => set("rules", e.target.value)} rows={10} className="font-mono text-xs" aria-label="Rules (Markdown)" />
                <p className="mt-1 text-xs text-muted-foreground">Markdown: **bold**, lists with 1. or -, headings with ###.</p>
              </TabsContent>
              <TabsContent value="preview" className="mt-3 rounded-lg border p-4">
                <Markdown>{f.rules || "_Nothing yet._"}</Markdown>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-4 lg:col-span-2">
        <Card className="lg:sticky lg:top-20">
          <CardHeader>
            <CardTitle>{isPublicEdit ? "Your changes" : "Points after approval"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <DiffView rows={preview} hideUnchanged={isPublicEdit} />
            <p className="flex gap-2 text-xs text-muted-foreground">
              <Info className="size-4 shrink-0" />
              {isPublicEdit
                ? "The public page keeps the current details until GSec or DGSec approves."
                : "The club still totals 100. Finished and live events keep their points."}
            </p>
            <div className={cn("flex flex-col gap-2")}>
              <Button onClick={() => submit(true)}>
                <Send /> Submit for approval
              </Button>
              {!isPublicEdit && (
                <Button variant="outline" onClick={() => submit(false)}>
                  <Save /> Save as draft
                </Button>
              )}
              <Button variant="ghost" asChild>
                <Link href="/app/competitions">Cancel</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={htmlFor} className="mb-1.5 block">
        {label}
      </Label>
      {children}
    </div>
  );
}
