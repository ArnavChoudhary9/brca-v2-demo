"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { Icon } from "@/components/shared/icon";
import { PageSkeleton } from "@/components/shared/skeletons";
import { useDemoQuery } from "@/lib/fakeApi";
import { isPublic } from "@/lib/comp";
import { clubStandings } from "@/lib/scoring";
import { useDemo } from "@/store";

export default function ClubsPage() {
  const { data: clubs, isLoading } = useDemoQuery(["clubs"], (s) => s.clubs);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const hostels = useDemo((s) => s.hostels);
  const users = useDemo((s) => s.users);

  const cards = useMemo(
    () =>
      clubs.map((club) => {
        const comps = competitions.filter((c) => c.clubId === club.id && isPublic(c));
        const st = clubStandings(club.id, hostels.map((h) => h.id), competitions, results, share);
        const leader = st[0]?.total > 0 ? hostels.find((h) => h.id === st[0].hostelId)?.name : undefined;
        return {
          club,
          total: comps.length,
          final: comps.filter((c) => c.status === "final").length,
          leader,
          secys: users.filter((u) => u.role === "club_secy" && u.clubId === club.id).map((u) => u.name),
        };
      }),
    [clubs, competitions, results, share, hostels, users],
  );

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="Clubs" description="Eight BRCA clubs organise the inter-hostel competitions. Each club's trophy is worth 100 points." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ club, total, final, leader, secys }) => (
          <Link key={club.id} href={`/clubs/${club.id}`} className="group">
            <Card className="h-full overflow-hidden pt-0 transition-shadow group-hover:shadow-md">
              <div className="h-1.5" style={{ backgroundColor: club.color }} />
              <CardContent className="space-y-3 pt-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-lg" style={{ backgroundColor: `${club.color}1f`, color: club.color }}>
                    <Icon name={club.icon} className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold group-hover:underline">{club.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {total} competitions · {final} final
                    </p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{club.description}</p>
                <div className="space-y-1 border-t pt-3 text-xs">
                  <p>
                    <span className="text-muted-foreground">Secretary: </span>
                    {secys.join(", ") || "—"}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Leading: </span>
                    {leader ?? "No results yet"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
