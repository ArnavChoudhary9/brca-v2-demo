"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Ban, ClipboardList, Eye, MoreHorizontal, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { PageSkeleton } from "@/components/shared/skeletons";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterSelect } from "@/components/public/filter-select";
import { can } from "@/lib/can";
import { byStart } from "@/lib/comp";
import { fmtDate, fmtTime, weight } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { isOpen, subCompId } from "@/lib/workflow";
import { compActions } from "@/components/workspace/comp-actions";
import { useCurrentUser, useDemo, useNow } from "@/store";
import type { Submission } from "@/types";

export default function MyCompetitionsPage() {
  return (
    <Guard action="comp.view_workspace" what="Competitions workspace">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const now = useNow();
  const { data: competitions, isLoading } = useDemoQuery(["ws-comps"], (s) => s.competitions);
  const submissions = useDemo((s) => s.submissions);
  const clubs = useDemo((s) => s.clubs);
  const manager = can(user, "comp.manage");
  const [club, setClub] = useState(user.clubId ?? "all");

  const list = useMemo(
    () => competitions.filter((c) => (manager ? c.clubId === user.clubId : club === "all" || c.clubId === club)).sort(byStart),
    [competitions, manager, user.clubId, club],
  );
  const openByComp = useMemo(() => {
    const m: Record<string, Submission[]> = {};
    for (const s of submissions) {
      const id = subCompId(s);
      if (id && isOpen(s)) (m[id] ??= []).push(s);
    }
    return m;
  }, [submissions]);
  const total = list.filter((c) => c.status !== "draft" && c.status !== "cancelled").reduce((t, c) => t + c.weight100, 0);
  const clubObj = clubs.find((c) => c.id === (manager ? user.clubId : club));

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        eyebrow={manager ? clubObj?.name : "All clubs · read only"}
        title={manager ? "My competitions" : "Competitions"}
        description={
          manager
            ? "Create, edit, enter results or cancel. Every change goes to GSec or DGSec for approval before it is public."
            : "Every club's competitions, including drafts and items waiting for approval."
        }
        actions={
          manager ? (
            <Button asChild>
              <Link href="/app/competitions/new">
                <Plus /> New competition
              </Link>
            </Button>
          ) : (
            <FilterSelect label="Club" value={club} onChange={setClub} options={[{ value: "all", label: "All clubs" }, ...clubs.map((c) => ({ value: c.id, label: c.short }))]} />
          )
        }
      />

      {clubObj && (
        <p className="mb-4 text-sm text-muted-foreground">
          {clubObj.short} allocation:{" "}
          <span className={total === 10000 ? "font-semibold text-emerald-700 dark:text-emerald-400" : "font-semibold text-red-600"}>{weight(total)} / 100 points</span>
          {manager && (
            <>
              {" · "}
              <Link href="/app/allocation" className="underline">
                Change allocation
              </Link>
            </>
          )}
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No competitions" description="Nothing here yet." />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Competition</TableHead>
                {!manager && <TableHead>Club</TableHead>}
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Points</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => {
                const open = openByComp[c.id] ?? [];
                const a = compActions(c, open, now, user);
                return (
                  <TableRow key={c.id}>
                    <TableCell className="min-w-44">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.venue}</p>
                    </TableCell>
                    {!manager && (
                      <TableCell>
                        <ClubChip clubId={c.clubId} />
                      </TableCell>
                    )}
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {fmtDate(c.startsAt)}
                      <span className="block text-xs text-muted-foreground">{fmtTime(c.startsAt)}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.status === "cancelled" && c.weight100 === 0 ? "0" : weight(c.weight100)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={c.status} />
                        {open.map((s) => (
                          <ToneBadge key={s.id} tone={s.status === "pending" ? "amber" : s.status === "returned" ? "red" : "grey"}>
                            {s.status === "pending" ? "Awaiting approval" : s.status === "returned" ? "Returned" : "Draft"} · {s.kind === "comp_edit" ? "edit" : s.kind === "comp_create" ? "new" : s.kind}
                          </ToneBadge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {c.status !== "draft" && (
                            <DropdownMenuItem asChild>
                              <Link href={`/competitions/${c.id}`}>
                                <Eye /> View public page
                              </Link>
                            </DropdownMenuItem>
                          )}
                          {a.mine && (
                            <>
                              <DropdownMenuItem asChild disabled={!a.edit}>
                                <Link href={`/app/competitions/${c.id}/edit`}>
                                  <Pencil /> Edit
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem asChild disabled={!a.results}>
                                <Link href={`/app/competitions/${c.id}/results`}>
                                  <ClipboardList /> Enter results
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem asChild disabled={!a.cancel} variant="destructive">
                                <Link href={`/app/competitions/${c.id}/cancel`}>
                                  <Ban /> Cancel competition
                                </Link>
                              </DropdownMenuItem>
                            </>
                          )}
                          {open.length > 0 && (
                            <DropdownMenuItem asChild>
                              <Link href={a.mine ? "/app/submissions" : `/app/approvals?item=${open[0].id}`}>
                                <ClipboardList /> {a.mine ? "See submission" : "Open in approvals"}
                              </Link>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
