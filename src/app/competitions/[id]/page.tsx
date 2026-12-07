"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Ban, CalendarDays, ChartNoAxesColumn, Clock, Download, Hourglass, Lock, MapPin, Radio, Scale, Trophy, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ClubChip } from "@/components/shared/club-chip";
import { StatusBadge } from "@/components/shared/status-badge";
import { Markdown } from "@/components/shared/markdown";
import { Missing } from "@/components/shared/missing";
import { DateIST } from "@/components/shared/date-ist";
import { Can } from "@/components/shared/guard";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { isPublic, METHOD_LABEL, resultRows } from "@/lib/comp";
import { downloadCsv } from "@/lib/csv";
import { fmtDate, fmtDateTime, fmtTime, pts, weight } from "@/lib/format";
import { proposeReallocation } from "@/lib/scoring";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import { toast } from "sonner";

export default function CompetitionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: comp, isLoading } = useDemoQuery(["competition", id], (s) => s.competitions.find((c) => c.id === id));
  const competitions = useDemo((s) => s.competitions);
  const result = useDemo((s) => s.results[id]);
  const share = useDemo((s) => s.config.shareTable);
  const hostels = useDemo((s) => s.hostels);
  const club = useDemo((s) => s.clubs.find((c) => c.id === comp?.clubId));

  const rows = useMemo(() => (comp && comp.status === "final" ? resultRows(comp, result, share) : []), [comp, result, share]);
  const realloc = useMemo(() => {
    if (!comp || comp.status !== "cancelled") return [];
    const siblings = competitions.filter((c) => c.clubId === comp.clubId && (c.id === comp.id || c.status !== "cancelled"));
    const next = proposeReallocation(Object.fromEntries(siblings.map((c) => [c.id, c.weight100])), comp.id);
    return siblings.filter((c) => c.id !== comp.id).map((c) => ({ comp: c, from: c.weight100, to: next[c.id] }));
  }, [comp, competitions]);

  if (isLoading) return <PageSkeleton />;
  if (!comp || !isPublic(comp)) return <Missing what="Competition" href="/competitions" back="competitions" />;

  const name = (h: string) => hostels.find((x) => x.id === h)?.name ?? h;
  const ties = tiedRanks(rows);

  const download = () => {
    downloadCsv(`${comp.id}-results.csv`, [
      ["Competition", comp.name],
      ["Club", club?.name ?? comp.clubId],
      ["Date (IST)", fmtDateTime(comp.startsAt)],
      ["Weight (points)", weight(comp.weight100)],
      ["Scoring", METHOD_LABEL[comp.scoringMethod]],
      ["Result version", result?.version ?? 1],
      [],
      ["Rank", "Hostel", comp.scoringMethod === "normalised" ? "Score" : "Position", "Points earned"],
      ...rows.map((r) => [r.rank, name(r.hostelId), r.raw, pts(r.total)]),
    ]);
    toast.success("Results downloaded", { description: `${comp.id}-results.csv` });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/competitions" className="text-sm text-muted-foreground hover:underline">
          ← Competitions
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ClubChip clubId={comp.clubId} />
          <StatusBadge status={comp.status} />
          {comp.onlineEntry && <span className="text-xs text-muted-foreground">Online entry</span>}
        </div>
        <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">{comp.name}</h1>
        <p className="mt-1.5 max-w-2xl text-muted-foreground">{comp.description}</p>
      </div>

      {comp.status === "cancelled" && (
        <Alert variant="destructive" className="border-destructive/40 bg-destructive/5">
          <Ban />
          <AlertTitle>Cancelled{comp.cancelledAt && <> on {fmtDate(comp.cancelledAt)}</>}</AlertTitle>
          <AlertDescription>
            <p>{comp.cancelReason}</p>
            {comp.reallocatedAt ? (
              <p className="mt-2">
                Its points were reallocated to the other {club?.short} competitions on <strong>{fmtDateTime(comp.reallocatedAt)}</strong>. Finished
                results were rescaled to the new weights.
              </p>
            ) : (
              <p className="mt-2">
                Its {weight(comp.weight100)} points will be split across the other {club?.short} competitions in proportion to their
                weights{comp.reallocationDueAt && <> on <strong>{fmtDateTime(comp.reallocationDueAt)}</strong></>}, unless the
                secretary proposes a different split and GSec approves it.
              </p>
            )}
            {realloc.length > 0 && !comp.reallocatedAt && (
              <ul className="mt-2 grid gap-1 text-foreground sm:grid-cols-2">
                {realloc.map((r) => (
                  <li key={r.comp.id} className="flex justify-between gap-3 rounded-md bg-background/70 px-2 py-1 tabular-nums">
                    <Link href={`/competitions/${r.comp.id}`} className="hover:underline">
                      {r.comp.name}
                    </Link>
                    <span>
                      {weight(r.from)} → <strong>{weight(r.to)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Fact icon={CalendarDays} label="Date" value={fmtDate(comp.startsAt)} />
        <Fact icon={Clock} label="Time (IST)" value={`${fmtTime(comp.startsAt)} – ${fmtTime(comp.endsAt)}`} />
        <Fact icon={MapPin} label="Venue" value={comp.venue} />
        <Fact
          icon={Scale}
          label="Weight"
          value={comp.reallocatedAt ? "Reallocated" : `${weight(comp.weight100)} of ${club?.short} 100`}
          hint={comp.prevWeight100 !== undefined ? `Last year: ${weight(comp.prevWeight100)}` : "New this year"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Trophy className="size-4 text-bronze" /> Results
              </CardTitle>
              {comp.status === "final" && rows.length > 0 && (
                <Can
                  action="csv.download"
                  fallback={
                    <Button asChild size="sm" variant="outline">
                      <Link href="/login">
                        <Lock /> Sign in to download
                      </Link>
                    </Button>
                  }
                >
                  <Button size="sm" variant="outline" onClick={download}>
                    <Download /> Download CSV
                  </Button>
                </Can>
              )}
            </CardHeader>
            <CardContent>
              <ResultsBody status={comp.status} startsAt={comp.startsAt}>
                <div className="-mx-2 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Rank</TableHead>
                        <TableHead>Hostel</TableHead>
                        <TableHead className="text-right">{comp.scoringMethod === "normalised" ? "Score" : "Position"}</TableHead>
                        <TableHead className="text-right">Points</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((r) => (
                        <TableRow key={r.hostelId}>
                          <TableCell>
                            <Rank rank={r.rank} tied={ties.has(r.rank)} />
                          </TableCell>
                          <TableCell className="font-medium">
                            <Link href={`/hostels/${r.hostelId}`} className="hover:underline">
                              {name(r.hostelId)}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{r.raw}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">{pts(r.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {comp.scoringMethod === "normalised"
                    ? `Points = score ÷ top score × ${weight(comp.weight100)}, rounded half-up to 2 decimals.`
                    : `Points = ${weight(comp.weight100)} × share (1st ${share.first}%, 2nd ${share.second}%, 3rd ${share.third}%, 4th ${share.fourth}%, participation ${share.participation}%).`}
                  {result?.approvedAt && (
                    <>
                      {" "}
                      {result.correctionReason ? "Corrected" : "Approved"} <DateIST iso={result.approvedAt} />, version {result.version}.
                    </>
                  )}
                  {result?.correctionReason && (
                    <span className="mt-2 block rounded-md border border-amber/50 bg-amber/10 px-2 py-1.5 text-foreground">
                      <strong>Corrected after Final:</strong> “{result.correctionReason}”
                    </span>
                  )}
                </p>
              </ResultsBody>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rules</CardTitle>
            </CardHeader>
            <CardContent>
              <Markdown>{comp.rules}</Markdown>
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <Row label="Scoring">{METHOD_LABEL[comp.scoringMethod]}</Row>
                <Row label="Eligibility">{comp.eligibility}</Row>
                <Row label="Entry">{comp.onlineEntry ? "Online, through the hostel secretary" : "At the venue"}</Row>
                <Row label="Organised by">
                  <Link href={`/clubs/${comp.clubId}`} className="hover:underline">
                    {club?.name}
                  </Link>
                </Row>
              </dl>
            </CardContent>
          </Card>
          <div className="flex flex-col gap-2">
            <Button asChild variant="outline" className="justify-start">
              <Link href={`/standings/${comp.clubId}`}>
                <ChartNoAxesColumn /> {club?.short} trophy standings
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link href="/calendar">
                <CalendarDays /> Open the calendar
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultsBody({ status, startsAt, children }: { status: string; startsAt: string; children: React.ReactNode }) {
  const msg: Record<string, [React.ElementType, string, string]> = {
    scheduled: [CalendarDays, "Not held yet", `Results appear here after the event on ${fmtDate(startsAt)} and GSec approval.`],
    live: [Radio, "Happening now", "Results appear here once the secretary submits them and GSec approves."],
    results_pending: [Hourglass, "Results awaiting approval", "The secretary has submitted results. They become public once GSec (or DGSec) approves them."],
    cancelled: [Ban, "Cancelled", "No results. The points are being reallocated."],
  };
  if (status === "final") return <>{children}</>;
  const [I, title, body] = msg[status] ?? [Users, "No results", ""];
  return (
    <div className="flex items-start gap-3 rounded-lg bg-muted/60 p-4 text-sm">
      <I className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function Fact({ icon: I, label, value, hint }: { icon: React.ElementType; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <I className="size-3.5" /> {label}
      </p>
      <p className="mt-1 font-medium">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="col-span-2">{children}</dd>
    </div>
  );
}
