"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { PageSkeleton } from "@/components/shared/skeletons";
import { EmptyState } from "@/components/shared/empty-state";
import { byStart, isPublic } from "@/lib/comp";
import { fmtTime, istDayKey, istParts } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo, useNow } from "@/store";
import type { Club, Competition } from "@/types";

// All day maths is on IST calendar dates ("YYYY-MM-DD"), never the browser's local timezone.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** Shift a day key by n days (pure calendar arithmetic in UTC). */
function addDays(k: string, n: number): string {
  const [y, m, d] = k.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return key(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
/** Monday = 0 … Sunday = 6 */
function dow(k: string): number {
  const [y, m, d] = k.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}
const mondayOf = (k: string) => addDays(k, -dow(k));
function label(k: string, opts: Intl.DateTimeFormatOptions) {
  const [y, m, d] = k.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...opts }).format(new Date(Date.UTC(y, m - 1, d)));
}

type View = "month" | "week" | "list";

export default function CalendarPage() {
  const now = useNow();
  const { data: competitions, isLoading } = useDemoQuery(["calendar"], (s) => s.competitions);
  const clubs = useDemo((s) => s.clubs);
  const today = istDayKey(new Date(now).toISOString());
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(today); // any day inside the visible month/week
  const [hidden, setHidden] = useState<string[]>([]);

  const clubById = useMemo(() => Object.fromEntries(clubs.map((c) => [c.id, c])), [clubs]);
  const visible = useMemo(() => competitions.filter((c) => isPublic(c) && !hidden.includes(c.clubId)).sort(byStart), [competitions, hidden]);
  const byDay = useMemo(() => {
    const m: Record<string, Competition[]> = {};
    for (const c of visible) (m[istDayKey(c.startsAt)] ??= []).push(c);
    return m;
  }, [visible]);

  if (isLoading) return <PageSkeleton />;

  const [cy, cm] = cursor.split("-").map(Number);
  const step = (dir: 1 | -1) => {
    if (view === "week") setCursor(addDays(cursor, 7 * dir));
    else {
      const t = new Date(Date.UTC(cy, cm - 1 + dir, 1));
      setCursor(key(t.getUTCFullYear(), t.getUTCMonth() + 1, 1));
    }
  };
  const title =
    view === "week"
      ? `${label(mondayOf(cursor), { day: "numeric", month: "short" })} – ${label(addDays(mondayOf(cursor), 6), { day: "numeric", month: "short", year: "numeric" })}`
      : `${MONTHS[cm - 1]} ${cy}`;

  return (
    <>
      <PageHeader title="Calendar" description="Every competition this tenure, coloured by club. Times are in IST." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList>
            <TabsTrigger value="month">Month</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>
        </Tabs>
        {view !== "list" && (
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => step(-1)} aria-label="Previous">
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCursor(today)}>
              Today
            </Button>
            <Button variant="outline" size="icon-sm" onClick={() => step(1)} aria-label="Next">
              <ChevronRight />
            </Button>
            <h2 className="ml-2 font-serif text-xl font-semibold">{title}</h2>
          </div>
        )}
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5" aria-label="Filter by club">
        {clubs.map((c) => {
          const off = hidden.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={!off}
              onClick={() => setHidden(off ? hidden.filter((x) => x !== c.id) : [...hidden, c.id])}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-opacity", off && "opacity-40")}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} />
              {c.short}
            </button>
          );
        })}
      </div>

      {view === "month" && <MonthGrid y={cy} m={cm} today={today} byDay={byDay} clubById={clubById} />}
      {view === "week" && <WeekGrid start={mondayOf(cursor)} today={today} byDay={byDay} clubById={clubById} />}
      {view === "list" && <ListView comps={visible} today={today} />}
    </>
  );
}

function EventPill({ c, club, compact }: { c: Competition; club?: Club; compact?: boolean }) {
  return (
    <Link
      href={`/competitions/${c.id}`}
      title={`${c.name} · ${fmtTime(c.startsAt)} · ${c.venue}`}
      className={cn(
        "block truncate rounded border-l-[3px] px-1 py-0.5 text-[10px] leading-tight font-medium hover:brightness-95 sm:px-1.5 sm:text-xs",
        c.status === "cancelled" && "line-through opacity-60",
      )}
      style={{ borderLeftColor: club?.color, backgroundColor: `${club?.color ?? "#888"}1a` }}
    >
      {!compact && <span className="hidden text-muted-foreground sm:inline">{fmtTime(c.startsAt)} </span>}
      {c.name}
    </Link>
  );
}

function MonthGrid({ y, m, today, byDay, clubById }: { y: number; m: number; today: string; byDay: Record<string, Competition[]>; clubById: Record<string, Club> }) {
  const first = key(y, m, 1);
  const start = mondayOf(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = days[35].slice(0, 7) === first.slice(0, 7) ? 6 : 5;
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-[11px] font-semibold text-muted-foreground uppercase">
        {DOW.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.slice(0, weeks * 7).map((k) => {
          const inMonth = k.slice(0, 7) === first.slice(0, 7);
          const list = byDay[k] ?? [];
          return (
            <div key={k} className={cn("min-h-20 min-w-0 border-r border-b p-1 last:border-r-0 sm:min-h-28 sm:p-1.5 [&:nth-child(7n)]:border-r-0", !inMonth && "bg-muted/30")}>
              <div className={cn("mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums", !inMonth && "text-muted-foreground/60", k === today && "bg-primary font-bold text-primary-foreground")}>
                {Number(k.slice(8))}
              </div>
              <div className="space-y-0.5">
                {list.slice(0, 3).map((c) => (
                  <EventPill key={c.id} c={c} club={clubById[c.clubId]} compact />
                ))}
                {list.length > 3 && <p className="px-1 text-[10px] text-muted-foreground">+{list.length - 3} more</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({ start, today, byDay, clubById }: { start: string; today: string; byDay: Record<string, Competition[]>; clubById: Record<string, Club> }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {days.map((k, i) => {
        const list = byDay[k] ?? [];
        return (
          <div key={k} className={cn("rounded-xl border bg-card p-2 md:min-h-56", k === today && "border-primary ring-1 ring-primary")}>
            <p className="mb-2 flex items-baseline gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
              {DOW[i]} <span className="font-serif text-lg text-foreground normal-case">{Number(k.slice(8))}</span>
            </p>
            <div className="space-y-1.5">
              {list.length === 0 && <p className="text-xs text-muted-foreground/70">No events</p>}
              {list.map((c) => (
                <Link
                  key={c.id}
                  href={`/competitions/${c.id}`}
                  className="block rounded-md border-l-4 p-2 text-xs hover:brightness-95"
                  style={{ borderLeftColor: clubById[c.clubId]?.color, backgroundColor: `${clubById[c.clubId]?.color ?? "#888"}14` }}
                >
                  <p className={cn("font-semibold", c.status === "cancelled" && "line-through")}>{c.name}</p>
                  <p className="text-muted-foreground">
                    {fmtTime(c.startsAt)} · {c.venue}
                  </p>
                  {c.status !== "scheduled" && <StatusBadge status={c.status} className="mt-1" />}
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ListView({ comps, today }: { comps: Competition[]; today: string }) {
  const [showPast, setShowPast] = useState(false);
  const list = comps.filter((c) => showPast || istDayKey(c.endsAt) >= today);
  const groups = useMemo(() => {
    const g: [string, Competition[]][] = [];
    for (const c of list) {
      const { year, month } = istParts(c.startsAt);
      const k = `${MONTHS[month - 1]} ${year}`;
      const last = g[g.length - 1];
      if (last && last[0] === k) last[1].push(c);
      else g.push([k, [c]]);
    }
    return g;
  }, [list]);
  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" onClick={() => setShowPast(!showPast)}>
        {showPast ? "Hide past events" : "Show past events"}
      </Button>
      {groups.length === 0 && <EmptyState title="No events" description="Nothing matches the selected clubs." />}
      {groups.map(([month, cs]) => (
        <section key={month}>
          <h3 className="mb-2 font-serif text-xl font-semibold">{month}</h3>
          <ul className="divide-y rounded-xl border bg-card">
            {cs.map((c) => (
              <li key={c.id}>
                <Link href={`/competitions/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-muted/40">
                  <div className="w-12 shrink-0 text-center">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">{label(istDayKey(c.startsAt), { weekday: "short" })}</p>
                    <p className="font-serif text-xl leading-none font-bold">{istParts(c.startsAt).day}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate font-medium", c.status === "cancelled" && "line-through")}>{c.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {fmtTime(c.startsAt)} · {c.venue}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
                    <ClubChip clubId={c.clubId} />
                    {c.status !== "scheduled" && <StatusBadge status={c.status} />}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
