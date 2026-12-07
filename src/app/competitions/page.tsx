"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { LayoutGrid, List, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { ClubChip } from "@/components/shared/club-chip";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { CompCard } from "@/components/public/comp-card";
import { FilterSelect } from "@/components/public/filter-select";
import { byStart, inWindow, isPublic, METHOD_LABEL, type DateWindow } from "@/lib/comp";
import { fmtDate, fmtTime, weight } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo, useNow } from "@/store";

const STATUSES = [
  { value: "all", label: "All statuses" },
  { value: "live", label: "Live" },
  { value: "scheduled", label: "Scheduled" },
  { value: "results_pending", label: "Results pending" },
  { value: "final", label: "Final" },
  { value: "cancelled", label: "Cancelled" },
];
const WINDOWS = [
  { value: "all", label: "Any date" },
  { value: "week", label: "This week" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

export default function CompetitionsPage() {
  const now = useNow();
  const { data: competitions, isLoading } = useDemoQuery(["competitions"], (s) => s.competitions);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const results = useDemo((s) => s.results);
  const [club, setClub] = useState("all");
  const [status, setStatus] = useState("all");
  const [when, setWhen] = useState<DateWindow>("all");
  const [hostel, setHostel] = useState("all");
  const [view, setView] = useState<"cards" | "table">("cards");

  const list = useMemo(
    () =>
      competitions
        .filter(isPublic)
        .filter((c) => club === "all" || c.clubId === club)
        .filter((c) => status === "all" || c.status === status)
        .filter((c) => inWindow(c, when, now))
        .filter((c) => hostel === "all" || (c.status === "final" && results[c.id]?.entries.some((e) => e.hostelId === hostel)))
        .sort(byStart),
    [competitions, club, status, when, hostel, now, results],
  );
  const filtered = club !== "all" || status !== "all" || when !== "all" || hostel !== "all";

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        eyebrow="Tenure 2026–27"
        title="Competitions"
        description="Every inter-hostel competition this tenure. Points from final results count towards each club's trophy and the BRCA Trophy."
      />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <FilterSelect label="Club" value={club} onChange={setClub} options={[{ value: "all", label: "All clubs" }, ...clubs.map((c) => ({ value: c.id, label: c.short }))]} />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={STATUSES} />
        <FilterSelect label="Date" value={when} onChange={(v) => setWhen(v as DateWindow)} options={WINDOWS} />
        <FilterSelect
          label="Hostel"
          value={hostel}
          onChange={setHostel}
          options={[{ value: "all", label: "Any hostel" }, ...hostels.map((h) => ({ value: h.id, label: `${h.name} (has a result)` }))]}
        />
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => { setClub("all"); setStatus("all"); setWhen("all"); setHostel("all"); }}>
            Clear
          </Button>
        )}
        <div className="flex items-center gap-1 sm:ml-auto">
          <span className="mr-2 text-sm text-muted-foreground tabular-nums">{list.length} shown</span>
          <ViewButton active={view === "cards"} onClick={() => setView("cards")} label="Cards">
            <LayoutGrid />
          </ViewButton>
          <ViewButton active={view === "table"} onClick={() => setView("table")} label="Table">
            <List />
          </ViewButton>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={SearchX} title="No competitions match" description="Try a different club, status or date." />
      ) : view === "cards" ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <CompCard key={c.id} comp={c} />
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Competition</TableHead>
                <TableHead>Club</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Venue</TableHead>
                <TableHead className="text-right">Points</TableHead>
                <TableHead>Scoring</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    <Link href={`/competitions/${c.id}`} className="hover:underline">
                      {c.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <ClubChip clubId={c.clubId} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {fmtDate(c.startsAt)} · {fmtTime(c.startsAt)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{c.venue}</TableCell>
                  <TableCell className="text-right tabular-nums">{weight(c.weight100)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{METHOD_LABEL[c.scoringMethod]}</TableCell>
                  <TableCell>
                    <StatusBadge status={c.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}

function ViewButton({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <Button variant="outline" size="icon-sm" onClick={onClick} aria-label={label} aria-pressed={active} className={cn(active && "bg-accent text-accent-foreground")}>
      {children}
    </Button>
  );
}
