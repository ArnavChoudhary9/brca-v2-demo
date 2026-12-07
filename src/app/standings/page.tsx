"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { HashChip } from "@/components/shared/hash-chip";
import { DateIST } from "@/components/shared/date-ist";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StandingsNav } from "@/components/public/standings-nav";
import { TrophyChart } from "@/components/public/trophy-chart";
import { pts } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import { useBrcaStandings } from "@/store/selectors";

export default function StandingsPage() {
  const { isLoading } = useDemoQuery(["standings"], () => null);
  const standings = useBrcaStandings();
  const hostels = useDemo((s) => s.hostels);
  const clubs = useDemo((s) => s.clubs);
  const snapshots = useDemo((s) => s.snapshots);
  const competitions = useDemo((s) => s.competitions);
  const name = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;
  const ties = tiedRanks(standings);
  const finals = useMemo(() => competitions.filter((c) => c.status === "final").length, [competitions]);
  const history = useMemo(() => [...snapshots].reverse(), [snapshots]);
  const chart = useMemo(() => standings.map((r) => ({ name: hostels.find((h) => h.id === r.hostelId)?.name ?? r.hostelId, total: r.total, rank: r.rank })), [standings, hostels]);
  const latest = history[0];

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        eyebrow="Tenure 2026–27"
        title="Standings"
        description={`The BRCA Trophy is the sum of each hostel's points across all eight club trophies (100 points each). ${finals} of ${competitions.filter((c) => c.status !== "draft").length} competitions are final so far.`}
        actions={latest && <HashChip hash={latest.hash} label="Snapshot" n={10} />}
      />
      <StandingsNav active="overall" />

      <div className="space-y-6">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>BRCA Trophy table</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="-mx-2 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-14">Rank</TableHead>
                    <TableHead>Hostel</TableHead>
                    {clubs.map((c) => (
                      <TableHead key={c.id} className="text-right">
                        <Link href={`/standings/${c.id}`} className="hover:underline" title={c.name}>
                          {c.short}
                        </Link>
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {standings.map((r) => (
                    <TableRow key={r.hostelId}>
                      <TableCell>
                        <Rank rank={r.rank} tied={ties.has(r.rank)} />
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">
                        <Link href={`/hostels/${r.hostelId}`} className="hover:underline">
                          {name(r.hostelId)}
                        </Link>
                      </TableCell>
                      {clubs.map((c) => (
                        <TableCell key={c.id} className="text-right text-muted-foreground tabular-nums">
                          {r.perClub[c.id] ? pts(r.perClub[c.id]) : "–"}
                        </TableCell>
                      ))}
                      <TableCell className="text-right font-semibold tabular-nums">{pts(r.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {ties.size > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                “=” marks a shared rank. Hostels on equal points share the rank and the next rank is skipped (1, 2, =3, =3, 5).
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Points by hostel</CardTitle>
            </CardHeader>
            <CardContent>
              <TrophyChart data={chart} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600" /> Snapshot history
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted-foreground">
                Every approved change creates a snapshot of the standings with its own hash, so anyone can check the
                numbers were not changed later.
              </p>
              <ol className="space-y-2">
                {history.map((s, i) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {s.reason}
                        {i === 0 && <span className="ml-2 text-xs font-semibold text-emerald-600">Latest</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <DateIST iso={s.at} />
                      </p>
                    </div>
                    <HashChip hash={s.hash} n={8} />
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
