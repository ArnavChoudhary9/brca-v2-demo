"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Missing } from "@/components/shared/missing";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { PageSkeleton } from "@/components/shared/skeletons";
import { resultRows } from "@/lib/comp";
import { pts, weight } from "@/lib/format";
import { ordinal, rankShared } from "@/lib/scoring";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import { useBrcaStandings } from "@/store/selectors";

export default function HostelPage() {
  const { id } = useParams<{ id: string }>();
  const { data: hostel, isLoading } = useDemoQuery(["hostel", id], (s) => s.hostels.find((h) => h.id === id));
  const standings = useBrcaStandings();
  const clubs = useDemo((s) => s.clubs);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const tenures = useDemo((s) => s.tenures);

  const row = standings.find((r) => r.hostelId === id);
  const tied = row ? standings.filter((r) => r.rank === row.rank).length > 1 : false;
  const history = useMemo(
    () =>
      competitions
        .filter((c) => c.status === "final" && results[c.id])
        .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
        .map((c) => {
          const rows = resultRows(c, results[c.id], share);
          return { comp: c, mine: rows.find((r) => r.hostelId === id), of: rows.length };
        }),
    [competitions, results, share, id],
  );
  const past = useMemo(
    () =>
      tenures
        .filter((t) => t.finalTotals)
        .map((t) => {
          const ranked = rankShared(Object.entries(t.finalTotals!).map(([hostelId, total]) => ({ hostelId, total })));
          const r = ranked.find((x) => x.hostelId === id);
          return { tenure: t, rank: r?.rank, total: r?.total ?? 0 };
        }),
    [tenures, id],
  );

  if (isLoading) return <PageSkeleton />;
  if (!hostel) return <Missing what="Hostel" href="/hostels" back="hostels" />;

  const maxClub = Math.max(1, ...clubs.map((c) => row?.perClub[c.id] ?? 0));

  return (
    <div className="space-y-6">
      <Link href="/hostels" className="text-sm text-muted-foreground hover:underline">
        ← Hostels
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-semibold">{hostel.name}</h1>
          <p className="text-muted-foreground">Cultural secretary: {hostel.cultSecyName}</p>
        </div>
        {row && (
          <div className="flex gap-3">
            <Stat label="BRCA rank" value={`${tied ? "=" : ""}${ordinal(row.rank)}`} />
            <Stat label="Points" value={pts(row.total)} />
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Points by club</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {clubs.map((c) => {
              const v = row?.perClub[c.id] ?? 0;
              return (
                <Link key={c.id} href={`/standings/${c.id}`} className="block text-sm hover:opacity-80">
                  <div className="mb-1 flex justify-between">
                    <span>{c.short}</span>
                    <span className="font-medium tabular-nums">{pts(v)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${(v / maxClub) * 100}%`, backgroundColor: c.color }} />
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Results this tenure</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="-mx-2 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Competition</TableHead>
                      <TableHead className="text-right">Result</TableHead>
                      <TableHead className="text-right">Place</TableHead>
                      <TableHead className="text-right">Points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map(({ comp, mine, of }) => (
                      <TableRow key={comp.id}>
                        <TableCell>
                          <Link href={`/competitions/${comp.id}`} className="font-medium hover:underline">
                            {comp.name}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <ClubChip clubId={comp.clubId} />
                            <DateIST iso={comp.startsAt} mode="date" />
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{mine?.raw ?? "Did not take part"}</TableCell>
                        <TableCell className="text-right tabular-nums">{mine ? `${mine.rank} of ${of}` : "—"}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {mine ? pts(mine.total) : "0.00"}
                          <span className="block text-[11px] font-normal text-muted-foreground">of {weight(comp.weight100)}</span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {past.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Past tenures</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {past.map((p) => (
                    <li key={p.tenure.id} className="flex items-center justify-between py-2">
                      <Link href="/tenures" className="font-medium hover:underline">
                        {p.tenure.label}
                        {p.tenure.winnerHostelId === id && <span className="ml-2 text-xs font-semibold text-bronze">🏆 Winner</span>}
                      </Link>
                      <span className="tabular-nums">
                        {p.rank ? ordinal(p.rank) : "—"} · {pts(p.total)} pts
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-2 text-center">
      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="font-serif text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
