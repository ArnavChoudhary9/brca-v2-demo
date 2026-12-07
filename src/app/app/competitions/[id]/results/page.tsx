"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CornerUpLeft, Hourglass, Send } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/public/filter-select";
import { ImpactPreview } from "@/components/approvals/impact-preview";
import { METHOD_LABEL } from "@/lib/comp";
import { fmtDate, pts, weight } from "@/lib/format";
import { compPoints, rankShared } from "@/lib/scoring";
import { previewImpact } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { useDemo, useNow } from "@/store";
import type { Competition, ResultEntry, Submission } from "@/types";

export default function ResultsEditorPage() {
  const { id } = useParams<{ id: string }>();
  const comp = useDemo((s) => s.competitions.find((c) => c.id === id));
  if (!comp) return <Missing what="Competition" href="/app/competitions" back="my competitions" />;
  return (
    <Guard action="results.submit" resource={{ clubId: comp.clubId }} what="Results editor">
      <Gate comp={comp} />
    </Guard>
  );
}

function Gate({ comp }: { comp: Competition }) {
  const now = useNow();
  const subs = useDemo((s) => s.submissions);
  const pending = subs.find((x) => x.status === "pending" && x.data.kind === "results" && x.data.compId === comp.id);
  const returned = subs.find((x) => x.status === "returned" && x.data.kind === "results" && x.data.compId === comp.id);

  const header = (
    <>
      <Link href="/app/competitions" className="text-sm text-muted-foreground hover:underline">
        ← My competitions
      </Link>
      <PageHeader className="mt-2" eyebrow={`${METHOD_LABEL[comp.scoringMethod]} · ${weight(comp.weight100)} points`} title={`Results: ${comp.name}`} description={`${fmtDate(comp.startsAt)} · ${comp.venue}. Results go public only after GSec or DGSec approves them.`} />
    </>
  );

  let block: React.ReactNode = null;
  if (pending)
    block = (
      <EmptyState
        icon={Hourglass}
        title="Results are waiting for approval"
        description="Withdraw them from My submissions if you need to change anything."
        action={
          <Button asChild variant="outline">
            <Link href="/app/submissions">My submissions</Link>
          </Button>
        }
      />
    );
  else if (comp.status === "final") block = <EmptyState title="Results are final" description="Corrections after Final are made by GSec with a reason, and create a new version." />;
  else if (comp.status === "cancelled") block = <EmptyState title="Competition cancelled" description="There are no results for a cancelled competition." />;
  else if (Date.parse(comp.startsAt) > now) block = <EmptyState title="Not held yet" description={`You can enter results once it starts on ${fmtDate(comp.startsAt)}.`} />;

  return (
    <>
      {header}
      {block ?? <Editor comp={comp} returned={returned} />}
    </>
  );
}

type Row = { took: boolean; score: string; position: string };

function Editor({ comp, returned }: { comp: Competition; returned?: Submission }) {
  const router = useRouter();
  const hostels = useDemo((s) => s.hostels);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const clubs = useDemo((s) => s.clubs);
  const submit = useDemo((s) => s.submitResults);
  const positions = comp.scoringMethod === "positions";

  const prefill = returned?.data.kind === "results" ? returned.data.entries : [];
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      hostels.map((h) => {
        const e = prefill.find((x) => x.hostelId === h.id);
        return [h.id, { took: !!e, score: e?.score100 !== undefined ? String(e.score100 / 100) : "", position: e?.position !== undefined ? String(e.position) : "" }];
      }),
    ),
  );
  const [touched, setTouched] = useState(false);
  const setRow = (h: string, patch: Partial<Row>) => setRows((r) => ({ ...r, [h]: { ...r[h], ...patch } }));

  const entries: ResultEntry[] = hostels
    .filter((h) => rows[h.id].took)
    .map((h) => (positions ? { hostelId: h.id, position: Number(rows[h.id].position || 0) } : { hostelId: h.id, score100: Math.round(Number(rows[h.id].score || 0) * 100) }));

  const errors: string[] = [];
  if (entries.length === 0) errors.push("Tick at least one hostel that took part.");
  if (positions) {
    const unset = hostels.filter((h) => rows[h.id].took && rows[h.id].position === "");
    if (unset.length) errors.push(`Pick a position for ${unset.map((h) => h.name).join(", ")}.`);
    for (const p of [1, 2, 3, 4]) if (entries.filter((e) => e.position === p).length > 1) errors.push(`More than one hostel is ${["", "1st", "2nd", "3rd", "4th"][p]}.`);
  } else {
    const bad = hostels.filter((h) => rows[h.id].took && (rows[h.id].score === "" || Number(rows[h.id].score) < 0 || Number.isNaN(Number(rows[h.id].score))));
    if (bad.length) errors.push(`Enter a score for ${bad.map((h) => h.name).join(", ")}.`);
  }

  const earned = compPoints(comp, entries, share);
  const ranked = rankShared(entries.map((e) => ({ hostelId: e.hostelId, total: earned[e.hostelId] ?? 0 })));
  const rankOf = Object.fromEntries(ranked.map((r) => [r.hostelId, r.rank]));
  const fake: Submission = { id: "preview", kind: "results", title: "", submittedBy: "", createdAt: "", status: "pending", data: { kind: "results", compId: comp.id, entries }, diff: [], decisions: [] };
  const impact = errors.length ? null : previewImpact({ competitions, results }, fake, { clubIds: clubs.map((c) => c.id), hostelIds: hostels.map((h) => h.id), share });

  const send = () => {
    setTouched(true);
    if (errors.length) {
      toast.error(errors[0]);
      return;
    }
    submit(comp.id, entries);
    toast.success("Results submitted", { description: "GSec and DGSec have been notified. Standings update once approved." });
    router.push("/app/submissions");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 lg:col-span-3">
        {returned && (
          <Alert className="mb-4 border-amber/60 bg-amber/10">
            <CornerUpLeft />
            <AlertTitle>Returned for changes</AlertTitle>
            <AlertDescription>“{returned.decisions.at(-1)?.reason}” Your earlier entries are filled in below.</AlertDescription>
          </Alert>
        )}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Hostels</CardTitle>
            <span className="text-sm text-muted-foreground tabular-nums">{entries.length} took part</span>
          </CardHeader>
          <CardContent className="px-2 sm:px-6">
            <div className="hidden grid-cols-[1.5rem_minmax(0,1fr)_8rem_4rem_4.5rem] gap-3 px-2 pb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase sm:grid">
              <span />
              <span>Hostel</span>
              <span>{positions ? "Position" : "Score"}</span>
              <span className="text-right">Rank</span>
              <span className="text-right">Points</span>
            </div>
            <ul className="divide-y">
              {hostels.map((h) => {
                const r = rows[h.id];
                return (
                  <li key={h.id} className={cn("grid grid-cols-[1.5rem_minmax(0,1fr)_7rem] items-center gap-x-3 gap-y-1 px-2 py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_8rem_4rem_4.5rem]", !r.took && "opacity-60")}>
                    <Checkbox checked={r.took} onCheckedChange={(v) => setRow(h.id, { took: !!v })} aria-label={`${h.name} took part`} />
                    <span className="truncate font-medium">{h.name}</span>
                    {positions ? (
                      <FilterSelect
                        label={`${h.name} position`}
                        value={r.position}
                        onChange={(v) => setRow(h.id, { position: v, took: true })}
                        options={[
                          { value: "1", label: "1st" },
                          { value: "2", label: "2nd" },
                          { value: "3", label: "3rd" },
                          { value: "4", label: "4th" },
                          { value: "0", label: "Participation" },
                        ]}
                        className="w-full"
                        placeholder="Position"
                      />
                    ) : (
                      <Input
                        type="number"
                        min={0}
                        step={0.25}
                        inputMode="decimal"
                        placeholder="Score"
                        value={r.score}
                        onChange={(e) => setRow(h.id, { score: e.target.value, took: true })}
                        aria-label={`${h.name} score`}
                        aria-invalid={touched && r.took && r.score === ""}
                      />
                    )}
                    <span className="col-start-2 text-xs text-muted-foreground tabular-nums sm:col-start-auto sm:text-right sm:text-sm">{r.took ? `#${rankOf[h.id]}` : "—"}</span>
                    <span className="col-start-3 text-right text-xs font-semibold tabular-nums sm:col-start-auto sm:text-sm">{r.took && (!positions || r.position !== "") ? pts(earned[h.id] ?? 0) : "—"}</span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="min-w-0 space-y-4 lg:col-span-2">
        <div className="space-y-4 lg:sticky lg:top-20">
          {impact ? <ImpactPreview lines={impact.lines} title="If approved: BRCA Trophy" /> : <ImpactPreview lines={[]} empty="Fill in the results to preview the standings." />}
          {touched && errors.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            {positions
              ? "Points = weight × share (1st 100%, 2nd 70%, 3rd 50%, 4th 30%, participation 10%)."
              : "Points = score ÷ top score × weight, rounded half-up to 2 decimals."}
          </p>
          <Button className="w-full" onClick={send}>
            <Send /> Submit for approval
          </Button>
        </div>
      </div>
    </div>
  );
}
