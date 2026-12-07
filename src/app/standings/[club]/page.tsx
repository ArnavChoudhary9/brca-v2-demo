"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { StatusBadge } from "@/components/shared/status-badge";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StandingsNav } from "@/components/public/standings-nav";
import { TrophyChart } from "@/components/public/trophy-chart";
import { byStart, isPublic } from "@/lib/comp";
import { pts, weight } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import { useClubStandings } from "@/store/selectors";

export default function ClubStandingsPage() {
  const { club: clubId } = useParams<{ club: string }>();
  const { data: club, isLoading } = useDemoQuery(["club-standings", clubId], (s) => s.clubs.find((c) => c.id === clubId));
  const standings = useClubStandings(clubId);
  const competitions = useDemo((s) => s.competitions);
  const hostels = useDemo((s) => s.hostels);
  const comps = useMemo(() => competitions.filter((c) => c.clubId === clubId && isPublic(c)).sort(byStart), [competitions, clubId]);
  const chart = useMemo(() => standings.map((r) => ({ name: hostels.find((h) => h.id === r.hostelId)?.name ?? r.hostelId, total: r.total, rank: r.rank })), [standings, hostels]);

  if (isLoading) return <PageSkeleton />;
  if (!club) return <Missing what="Club" href="/standings" back="standings" />;

  const name = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;
  const ties = tiedRanks(standings);
  const counted = comps.filter((c) => c.status !== "cancelled").reduce((t, c) => t + c.weight100, 0);
  const decided = comps.filter((c) => c.status === "final").reduce((t, c) => t + c.weight100, 0);
  const cancelled = comps.filter((c) => c.status === "cancelled");
  const anyPoints = standings.some((r) => r.total > 0);

  return (
    <>
      <PageHeader
        eyebrow="Club trophy · 2026–27"
        title={`${club.short} trophy`}
        description={`${club.name}'s 100 points are split across its competitions. ${weight(decided)} points decided so far.`}
      />
      <StandingsNav active={club.id} />

      {cancelled.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber/50 bg-amber/10 p-4 text-sm">
          {cancelled.map((c) => (
            <p key={c.id}>
              <Link href={`/competitions/${c.id}`} className="font-semibold hover:underline">
                {c.name}
              </Link>{" "}
              was cancelled.{" "}
              {c.reallocatedAt
                ? "Its points were reallocated to the other events, which again add up to 100."
                : `Its ${weight(c.weight100)} points are waiting to be reallocated, so the remaining events currently add up to ${weight(counted)}.`}
            </p>
          ))}
        </div>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Points per competition</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="-mx-2 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">Rank</TableHead>
                  <TableHead>Hostel</TableHead>
                  {comps.map((c) => (
                    <TableHead key={c.id} className="min-w-28 text-right align-bottom">
                      <Link href={`/competitions/${c.id}`} className={cn("block py-1 leading-tight hover:underline", c.status === "cancelled" && "line-through opacity-60")}>
                        {c.name}
                      </Link>
                      <span className="block text-[11px] font-normal text-muted-foreground tabular-nums">{weight(c.weight100)} pts</span>
                      {c.status !== "final" && <StatusBadge status={c.status} className="mt-1" />}
                    </TableHead>
                  ))}
                  <TableHead className="text-right align-bottom">Total</TableHead>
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
                    {comps.map((c) => (
                      <TableCell key={c.id} className="text-right text-muted-foreground tabular-nums">
                        {c.status === "final" ? (r.perComp[c.id] !== undefined ? pts(r.perComp[c.id]) : "0.00") : "—"}
                      </TableCell>
                    ))}
                    <TableCell className="text-right font-semibold tabular-nums">{pts(r.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">“—” means the competition is not final yet. Only approved results count.</p>
        </CardContent>
      </Card>

      {anyPoints && (
        <Card>
          <CardHeader>
            <CardTitle>{club.short} points by hostel</CardTitle>
          </CardHeader>
          <CardContent>
            <TrophyChart data={chart} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
