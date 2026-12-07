"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, CalendarDays, CircleCheck, HandHelping, Package, Trophy, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { ToneBadge } from "@/components/shared/status-badge";
import { DateIST } from "@/components/shared/date-ist";
import { CompCard } from "@/components/public/comp-card";
import { BorrowCard } from "@/components/inventory/borrow-card";
import { ConditionBadge } from "@/components/inventory/bits";
import { DAY } from "@/lib/clock";
import { byStart } from "@/lib/comp";
import { pts } from "@/lib/format";
import { isActiveBorrow } from "@/lib/inventory";
import { clubStandings, ordinal } from "@/lib/scoring";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo, useNow } from "@/store";
import { useBrcaStandings } from "@/store/selectors";
import type { Competition, Hostel } from "@/types";

export default function HostelDashboardPage() {
  const user = useCurrentUser();
  return (
    <Guard action="hostel.dashboard" resource={{ hostelId: user.hostelId }} what="Hostel dashboard">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { data: hostel, isLoading } = useDemoQuery(["hostel-dash", user.hostelId], (s) => s.hostels.find((h) => h.id === user.hostelId));
  if (isLoading) return <PageSkeleton />;
  if (!hostel) return <EmptyState title="No hostel on your profile" description="Ask an Admin to assign your hostel." />;
  return <Dashboard hostel={hostel} />;
}

function Dashboard({ hostel }: { hostel: Hostel }) {
  const now = useNow();
  const standings = useBrcaStandings();
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const inventory = useDemo((s) => s.inventory);
  const requests = useDemo((s) => s.borrowRequests);

  const row = standings.find((r) => r.hostelId === hostel.id);
  const leader = standings[0];
  const byClub = useMemo(
    () =>
      clubs.map((c) => {
        const rows = clubStandings(c.id, hostels.map((h) => h.id), competitions, results, share);
        const mine = rows.find((r) => r.hostelId === hostel.id)!;
        return { club: c, total: mine.total, rank: mine.rank, held: rows.some((r) => r.total > 0) };
      }),
    [clubs, hostels, competitions, results, share, hostel.id],
  );
  const maxClub = Math.max(1, ...byClub.map((b) => b.total));

  const upcoming = competitions.filter((c) => ["scheduled", "live"].includes(c.status) && Date.parse(c.endsAt) >= now && Date.parse(c.startsAt) <= now + 14 * DAY).sort(byStart);
  const entries = competitions.filter((c) => c.onlineEntry && c.status === "scheduled").sort(byStart);
  const items = inventory.filter((i) => i.holder.type === "hostel" && i.holder.id === hostel.id);
  const isMine = (h: { type: string; id?: string }) => h.type === "hostel" && h.id === hostel.id;
  const borrowOut = requests.filter((b) => isMine(b.borrower) && isActiveBorrow(b));
  const lendIn = requests.filter((b) => isMine(b.lender) && isActiveBorrow(b));

  return (
    <>
      <PageHeader
        eyebrow="Hostel dashboard"
        title={hostel.name}
        description="Your hostel's standing, events coming up, team entries and the items you hold or borrow."
        actions={
          <Button asChild variant="outline">
            <Link href={`/hostels/${hostel.id}`}>
              Public hostel page <ArrowRight />
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={Trophy} label="BRCA Trophy rank" value={row ? ordinal(row.rank) : "—"} hint={row && leader && row.hostelId !== leader.hostelId ? `${pts(leader.total - row.total)} pts behind the leader` : "Leading the Trophy"} />
        <Stat icon={CircleCheck} label="Trophy points" value={row ? pts(row.total) : "0"} hint={`Across ${byClub.filter((b) => b.total > 0).length} clubs`} />
        <Stat icon={HandHelping} label="Borrowed items" value={String(borrowOut.filter((b) => b.status === "handed_over").length)} hint={(() => { const n = borrowOut.filter((b) => b.status === "requested").length; return `${n} request${n === 1 ? "" : "s"} waiting`; })()} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-4" /> Points by club
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {byClub.map(({ club, total, rank, held }) => (
                <li key={club.id}>
                  <Link href={`/standings/${club.id}`} className="block hover:opacity-80">
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{club.name}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {held ? (
                          <>
                            <span className="font-semibold text-foreground">{pts(total)}</span> pts · {ordinal(rank)}
                          </>
                        ) : (
                          "No results yet"
                        )}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${(total / maxClub) * 100}%`, backgroundColor: club.color }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-4" /> Next two weeks
            </CardTitle>
            <Button asChild size="sm" variant="ghost">
              <Link href="/calendar">Calendar</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcoming.length ? upcoming.map((c) => <CompCard key={c.id} comp={c} />) : <p className="text-sm text-muted-foreground">Nothing scheduled in the next two weeks.</p>}
          </CardContent>
        </Card>

        <TeamEntries comps={entries} hostel={hostel} />

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Package className="size-4" /> Hostel items
            </CardTitle>
            <Button asChild size="sm" variant="ghost">
              <Link href="/app/inventory">Inventory</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {items.length ? (
              <ul className="divide-y">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{i.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{i.place}</span>
                    </span>
                    <ConditionBadge c={i.condition} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Your hostel doesn&apos;t hold any BRCA items.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold">Borrow requests</h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/app/inventory?tab=browse">Borrow an item</Link>
          </Button>
        </div>
        {borrowOut.length + lendIn.length === 0 ? (
          <EmptyState icon={HandHelping} title="No active borrow requests" description="Request instruments, speakers or costumes from clubs and the BRCA Store." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {lendIn.map((b) => (
              <BorrowCard key={b.id} b={b} lender />
            ))}
            {borrowOut.map((b) => (
              <BorrowCard key={b.id} b={b} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function Stat({ icon: I, label, value, hint }: { icon: typeof Trophy; label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <I className="size-3.5" /> {label}
        </p>
        <p className="mt-2 font-serif text-3xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

/** Online-entry competitions. Registering is UI only in the prototype (kept for this visit). */
function TeamEntries({ comps: list, hostel }: { comps: Competition[]; hostel: Hostel }) {
  const [registered, setRegistered] = useState<string[]>([]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UsersRound className="size-4" /> Team entries
        </CardTitle>
      </CardHeader>
      <CardContent>
        {list.length ? (
          <ul className="divide-y">
            {list.map((c) => {
              const done = registered.includes(c.id);
              return (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/competitions/${c.id}`} className="min-w-0 hover:underline">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      <DateIST iso={c.startsAt} mode="date" /> · {c.venue}
                    </span>
                  </Link>
                  {done ? (
                    <ToneBadge tone="green">
                      <CircleCheck /> Entered
                    </ToneBadge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRegistered((r) => [...r, c.id]);
                        toast.success(`${hostel.name} entered for ${c.name}`, { description: "The club secretary will see your team list." });
                      }}
                    >
                      Enter team
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No competitions take online entries right now.</p>
        )}
      </CardContent>
    </Card>
  );
}
