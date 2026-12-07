"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { fmtDate, pts } from "@/lib/format";
import { rankShared } from "@/lib/scoring";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import { useBrcaStandings } from "@/store/selectors";
import { ACTIVE_TENURE_ID } from "@/mock";

export default function TenuresPage() {
  const { data: tenures, isLoading } = useDemoQuery(["tenures"], (s) => s.tenures);
  const hostels = useDemo((s) => s.hostels);
  const standings = useBrcaStandings();
  const name = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;
  const sorted = useMemo(() => [...tenures].sort((a, b) => Date.parse(b.start) - Date.parse(a.start)), [tenures]);
  const archives = useMemo(
    () => sorted.filter((t) => t.finalTotals).map((t) => ({ t, rows: rankShared(Object.entries(t.finalTotals!).map(([hostelId, total]) => ({ hostelId, total }))) })),
    [sorted],
  );

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Tenures" description="Each tenure runs from July to June. Completed tenures keep their final standings as a closed record." />

      <ol className="relative mb-8 space-y-4 border-l-2 border-border pl-6">
        {sorted.map((t) => {
          const leader = t.status === "active" && t.id === ACTIVE_TENURE_ID ? standings[0] : undefined;
          return (
            <li key={t.id} className="relative">
              <span className={cn("absolute top-5 -left-[33px] size-4 rounded-full border-4 border-background", t.status === "active" ? "bg-emerald-500" : t.status === "completed" ? "bg-bronze" : "bg-muted-foreground/40")} />
              <Card>
                <CardContent className="flex flex-wrap items-center gap-4 pt-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif text-2xl font-semibold">{t.label}</h2>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {fmtDate(t.start)} – {fmtDate(t.end)}
                    </p>
                  </div>
                  {t.winnerHostelId && (
                    <div className="flex items-center gap-2 rounded-lg bg-amber/15 px-3 py-2">
                      <Trophy className="size-5 text-bronze" />
                      <div>
                        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Winner</p>
                        <Link href={`/hostels/${t.winnerHostelId}`} className="font-semibold hover:underline">
                          {name(t.winnerHostelId)}
                        </Link>
                      </div>
                    </div>
                  )}
                  {leader && (
                    <div className="text-sm">
                      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Leading now</p>
                      <Link href="/standings" className="font-semibold hover:underline">
                        {name(leader.hostelId)} · {pts(leader.total)}
                      </Link>
                    </div>
                  )}
                  {t.status === "upcoming" && <p className="text-sm text-muted-foreground">{t.draftAllocation ? `Set up: ${t.draftAllocation.length} competitions drafted from last year.` : "Allocations and secretaries are set during handover."}</p>}
                  {t.status === "active" && t.id !== ACTIVE_TENURE_ID && <p className="text-sm text-muted-foreground">Just started: {t.draftAllocation?.length ?? 0} competitions drafted, no results yet.</p>}
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ol>

      {archives.map(({ t, rows }) => {
        const ties = tiedRanks(rows);
        return (
          <Card key={t.id}>
            <CardHeader>
              <CardTitle>Archive: {t.label} final standings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="-mx-2 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-14">Rank</TableHead>
                      <TableHead>Hostel</TableHead>
                      <TableHead className="text-right">BRCA Trophy points</TableHead>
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
                        <TableCell className="text-right tabular-nums">{pts(r.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
