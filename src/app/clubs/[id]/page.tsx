"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Missing } from "@/components/shared/missing";
import { Icon } from "@/components/shared/icon";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { CompCard } from "@/components/public/comp-card";
import { byStart, isPublic } from "@/lib/comp";
import { pts } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import { useClubStandings } from "@/store/selectors";

export default function ClubPage() {
  const { id } = useParams<{ id: string }>();
  const { data: club, isLoading } = useDemoQuery(["club", id], (s) => s.clubs.find((c) => c.id === id));
  const competitions = useDemo((s) => s.competitions);
  const users = useDemo((s) => s.users);
  const hostels = useDemo((s) => s.hostels);
  const announcements = useDemo((s) => s.announcements);
  const standings = useClubStandings(id);
  const comps = useMemo(() => competitions.filter((c) => c.clubId === id && isPublic(c)).sort(byStart), [competitions, id]);
  const secys = useMemo(() => users.filter((u) => u.role === "club_secy" && u.clubId === id), [users, id]);
  const news = useMemo(() => announcements.filter((a) => a.clubId === id), [announcements, id]);

  if (isLoading) return <PageSkeleton />;
  if (!club) return <Missing what="Club" href="/clubs" back="clubs" />;

  const name = (h: string) => hostels.find((x) => x.id === h)?.name ?? h;
  const ties = tiedRanks(standings);
  const started = standings.some((r) => r.total > 0);

  return (
    <div className="space-y-6">
      <Link href="/clubs" className="text-sm text-muted-foreground hover:underline">
        ← Clubs
      </Link>
      <div className="flex items-center gap-4">
        <span className="flex size-14 items-center justify-center rounded-xl" style={{ backgroundColor: `${club.color}1f`, color: club.color }}>
          <Icon name={club.icon} className="size-7" />
        </span>
        <div>
          <h1 className="font-serif text-3xl font-semibold sm:text-4xl">{club.name}</h1>
          <p className="text-muted-foreground">{club.description}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <section>
            <h2 className="mb-3 font-serif text-2xl font-semibold">Competitions this tenure</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {comps.map((c) => (
                <CompCard key={c.id} comp={c} />
              ))}
            </div>
          </section>
          {news.length > 0 && (
            <section>
              <h2 className="mb-3 font-serif text-2xl font-semibold">Announcements</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {news.map((a) => (
                  <li key={a.id}>
                    <Link href={`/announcements/${a.id}`} className="block p-3 hover:bg-muted/40">
                      <p className="font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        <DateIST iso={a.at} mode="date" />
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Secretaries</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {secys.map((u) => (
                <div key={u.id} className="flex items-center gap-3">
                  <UserAvatar name={u.name} role={u.role} />
                  <div className="min-w-0">
                    <p className="font-medium">{u.name}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <Mail className="size-3" /> {u.email}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{club.short} trophy</CardTitle>
              <Button asChild size="sm" variant="ghost">
                <Link href={`/standings/${club.id}`}>
                  Details <ArrowRight />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {started ? (
                <ol className="divide-y">
                  {standings.map((r) => (
                    <li key={r.hostelId}>
                      <Link href={`/hostels/${r.hostelId}`} className="flex items-center gap-3 py-1.5 text-sm hover:opacity-80">
                        <Rank rank={r.rank} tied={ties.has(r.rank)} className="text-base" />
                        <span className="flex-1">{name(r.hostelId)}</span>
                        <span className="font-semibold tabular-nums">{pts(r.total)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No final results yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
