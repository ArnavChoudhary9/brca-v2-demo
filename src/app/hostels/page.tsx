"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { pts } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { useBrcaStandings } from "@/store/selectors";

export default function HostelsPage() {
  const { data: hostels, isLoading } = useDemoQuery(["hostels"], (s) => s.hostels);
  const standings = useBrcaStandings();
  const ties = tiedRanks(standings);
  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Hostels" description="Thirteen hostels compete for the BRCA Trophy. Ordered by current rank." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {standings.map((r) => {
          const h = hostels.find((x) => x.id === r.hostelId);
          if (!h) return null;
          return (
            <Link key={h.id} href={`/hostels/${h.id}`} className="group">
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardContent className="flex items-center gap-4 pt-4">
                  <Rank rank={r.rank} tied={ties.has(r.rank)} className="min-w-10 text-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-xl font-semibold group-hover:underline">{h.name}</p>
                    <p className="truncate text-xs text-muted-foreground">Cultural secretary: {h.cultSecyName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{pts(r.total)}</p>
                    <p className="text-[11px] text-muted-foreground">points</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
