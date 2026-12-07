"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, CalendarDays, Megaphone, Pin, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HashChip } from "@/components/shared/hash-chip";
import { StatusBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { EmptyState } from "@/components/shared/empty-state";
import { Rank, tiedRanks } from "@/components/shared/rank";
import { CompCard } from "@/components/public/comp-card";
import { pts } from "@/lib/format";
import { byStart, inWindow, isPublic, resultRows } from "@/lib/comp";
import { useDemo, useNow } from "@/store";
import { useBrcaStandings, useLatestSnapshot } from "@/store/selectors";

export default function HomePage() {
  const now = useNow();
  const standings = useBrcaStandings();
  const snapshot = useLatestSnapshot();
  const hostels = useDemo((s) => s.hostels);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const announcements = useDemo((s) => s.announcements);
  const name = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;

  const live = useMemo(() => competitions.filter((c) => c.status === "live"), [competitions]);
  const week = useMemo(
    () =>
      competitions
        .filter((c) => isPublic(c) && ["scheduled", "live"].includes(c.status) && inWindow(c, "week", now))
        .sort(byStart),
    [competitions, now],
  );
  const latest = useMemo(
    () =>
      competitions
        .filter((c) => c.status === "final" && results[c.id])
        .sort((a, b) => Date.parse(results[b.id].approvedAt ?? b.endsAt) - Date.parse(results[a.id].approvedAt ?? a.endsAt))
        .slice(0, 3)
        .map((c) => ({ comp: c, top: resultRows(c, results[c.id], share).slice(0, 3) })),
    [competitions, results, share],
  );
  const news = useMemo(
    () => [...announcements].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Date.parse(b.at) - Date.parse(a.at)).slice(0, 4),
    [announcements],
  );
  const top5 = standings.slice(0, 5);
  const ties = tiedRanks(standings);

  return (
    <div className="space-y-8">
      {live.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300/60 bg-red-50 px-4 py-3 text-sm dark:border-red-500/30 dark:bg-red-500/10">
          <StatusBadge status="live" label="Live now" />
          {live.map((c) => (
            <Link key={c.id} href={`/competitions/${c.id}`} className="flex items-center gap-2 font-medium hover:underline">
              <ClubChip clubId={c.clubId} /> {c.name} · {c.venue}
            </Link>
          ))}
        </div>
      )}

      <section className="relative overflow-hidden rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 sm:py-14 dark:bg-plum">
        <div className="absolute -top-20 -right-16 size-72 rounded-full bg-amber/20 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-amber uppercase">Tenure 2026–27</p>
          <h1 className="font-serif text-4xl leading-[1.1] font-semibold sm:text-5xl">
            Board for Recreation and Creative Activities
          </h1>
          <p className="mt-4 text-base text-primary-foreground/80 sm:text-lg">
            Thirteen hostels. Eight clubs. One BRCA Trophy. Follow every competition, result and point, all
            verified and on the record.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-amber text-plum hover:bg-amber/90">
              <Link href="/standings">
                <Trophy /> See standings
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link href="/calendar">
                <CalendarDays /> Calendar
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-serif text-2xl">BRCA Trophy: top 5</CardTitle>
            {snapshot && <HashChip hash={snapshot.hash} label="Snapshot" n={8} />}
          </CardHeader>
          <CardContent>
            <ol className="divide-y">
              {top5.map((r) => (
                <li key={r.hostelId}>
                  <Link href={`/hostels/${r.hostelId}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                    <Rank rank={r.rank} tied={ties.has(r.rank)} />
                    <span className="flex-1 font-medium">{name(r.hostelId)}</span>
                    <span className="font-semibold tabular-nums">{pts(r.total)}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {snapshot && (
                <p className="text-xs text-muted-foreground">
                  As of <DateIST iso={snapshot.at} /> · {snapshot.reason}
                </p>
              )}
              <Button asChild size="sm" variant="ghost">
                <Link href="/standings">
                  Full standings <ArrowRight />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Try the prototype</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Use the <strong className="text-foreground">role switcher</strong> (top right) to become a club secretary,
              GSec, Finance, the FIC and more. Each role sees its own sidebar and actions.
            </p>
            <p>Everything you do is saved in this browser and seen by the other roles. Reset any time from the same menu.</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/demo">Demo flows</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold">Next 7 days</h2>
          <Button asChild size="sm" variant="ghost">
            <Link href="/competitions">
              All competitions <ArrowRight />
            </Link>
          </Button>
        </div>
        {week.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {week.map((c) => (
              <CompCard key={c.id} comp={c} />
            ))}
          </div>
        ) : (
          <EmptyState icon={CalendarDays} title="Nothing this week" description="No competitions are scheduled in the next 7 days." />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 font-serif text-2xl font-semibold">Latest results</h2>
          <div className="space-y-3">
            {latest.map(({ comp, top }) => (
              <Link key={comp.id} href={`/competitions/${comp.id}`} className="block rounded-xl border bg-card p-4 transition-shadow hover:shadow-md">
                <div className="flex flex-wrap items-center gap-2">
                  <ClubChip clubId={comp.clubId} />
                  <span className="font-semibold">{comp.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    <DateIST iso={comp.startsAt} mode="date" />
                  </span>
                </div>
                <ol className="mt-2 grid grid-cols-3 gap-2 text-sm">
                  {top.map((r) => (
                    <li key={r.hostelId} className="rounded-lg bg-muted/60 px-2 py-1.5">
                      <span className="text-xs font-semibold text-bronze">#{r.rank}</span>{" "}
                      <span className="font-medium">{name(r.hostelId)}</span>
                      <div className="text-xs text-muted-foreground tabular-nums">{pts(r.total)} pts</div>
                    </li>
                  ))}
                </ol>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold">Announcements</h2>
            <Button asChild size="sm" variant="ghost">
              <Link href="/announcements">
                All <ArrowRight />
              </Link>
            </Button>
          </div>
          <ul className="divide-y rounded-xl border bg-card">
            {news.map((a) => (
              <li key={a.id}>
                <Link href={`/announcements/${a.id}`} className="flex gap-3 p-4 hover:bg-muted/40">
                  {a.pinned ? <Pin className="mt-0.5 size-4 shrink-0 text-amber" /> : <Megaphone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{a.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                      {a.clubId && <ClubChip clubId={a.clubId} />}
                      <DateIST iso={a.at} mode="relative" />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
