"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CircleCheck, CopyPlus, FilePenLine, Flag, Sparkles, TriangleAlert, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { FilterSelect } from "@/components/public/filter-select";
import { CorrectionDialog } from "@/components/tenures/correction-dialog";
import { can, ROLE_SHORT } from "@/lib/can";
import { fmtDate, pts, weight } from "@/lib/format";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useCurrentUser, useDemo } from "@/store";
import { useBrcaStandings } from "@/store/selectors";
import { ACTIVE_TENURE_ID } from "@/mock";
import type { Competition, Role, RoleAssignment, Tenure } from "@/types";

export default function TenuresWorkspacePage() {
  return (
    <Guard action="tenures.view" what="Tenures & handover">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: tenures, isLoading } = useDemoQuery(["tenures"], (s) => s.tenures);
  const user = useCurrentUser();
  const manage = can(user, "tenures.manage");
  const sorted = useMemo(() => [...tenures].sort((a, b) => a.start.localeCompare(b.start)), [tenures]);
  const next = sorted.find((t) => t.status === "upcoming");
  // Pin the two tenures when the wizard opens: closing flips which one is "active".
  const [wizard, setWizard] = useState<{ activeId: string; nextId?: string } | null>(null);
  const wActive = wizard && tenures.find((t) => t.id === wizard.activeId);
  const wNext = wizard?.nextId ? tenures.find((t) => t.id === wizard.nextId) : undefined;

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader
        eyebrow="Leadership"
        title="Tenures & handover"
        description={manage ? "Set up next year, hand over to the new office-bearers and close this tenure. Corrections to final results are made here too." : "Read-only: only GSec can set up tenures, run the handover and correct results."}
      />
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {sorted.map((t) => (
          <TenureCard key={t.id} t={t} manage={manage} onHandover={() => setWizard({ activeId: t.id, nextId: next?.id })} wizardOpen={!!wizard} />
        ))}
      </div>
      {wActive && <Wizard active={wActive} next={wNext} onClose={() => setWizard(null)} />}
      {next?.draftAllocation && <DraftAllocation t={next} />}
      <Corrections />
    </>
  );
}

function TenureCard({ t, manage, onHandover, wizardOpen }: { t: Tenure; manage: boolean; onHandover: () => void; wizardOpen: boolean }) {
  const setup = useDemo((s) => s.setupTenure);
  const hostels = useDemo((s) => s.hostels);
  const users = useDemo((s) => s.users);
  const all = useDemo((s) => s.roleAssignments);
  const mine = all.filter((r) => r.tenureId === t.id);
  const live = mine.filter((r) => r.status !== "ended").length;
  return (
    <Card className={cn(t.status === "active" && "border-emerald-500/50")}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2 font-serif text-2xl">
          {t.label} <StatusBadge status={t.status} />
        </CardTitle>
        <CardDescription>
          {fmtDate(t.start)} – {fmtDate(t.end)}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {t.winnerHostelId && (
          <p className="flex items-center gap-1.5">
            <Trophy className="size-4 text-bronze" /> Winner: <span className="font-semibold">{hostels.find((h) => h.id === t.winnerHostelId)?.name}</span>
          </p>
        )}
        {t.closedAt && (
          <p className="text-xs text-muted-foreground">
            Closed by {users.find((u) => u.id === t.closedBy)?.name} <DateIST iso={t.closedAt} mode="relative" />
          </p>
        )}
        <p className="text-muted-foreground">{t.status === "completed" ? (mine.length ? `${mine.length} role assignments ended` : "Archived") : `${live} role assignments${t.status === "upcoming" && live ? " named" : ""}`}</p>
        {t.status === "upcoming" &&
          (t.setupAt ? (
            <p className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <CircleCheck className="size-4" /> Set up: {t.draftAllocation?.length} competitions drafted
            </p>
          ) : manage ? (
            <Button
              size="sm"
              onClick={() => {
                setup(t.id);
                toast.success(`${t.label} set up`, { description: "This year's allocation was copied as a draft. Secretaries can adjust it." });
              }}
            >
              <CopyPlus /> Set up {t.label}
            </Button>
          ) : (
            <p className="text-muted-foreground">Not set up yet.</p>
          ))}
        {t.status === "active" && t.id === ACTIVE_TENURE_ID && manage && !wizardOpen && (
          <Button size="sm" variant="outline" onClick={onHandover}>
            <Flag /> Start handover
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function DraftAllocation({ t }: { t: Tenure }) {
  const clubs = useDemo((s) => s.clubs);
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{t.label} draft allocation</CardTitle>
        <CardDescription>Copied from this year. Competitions keep their series, so results stay comparable across years.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {clubs.map((c) => {
          const rows = t.draftAllocation!.filter((r) => r.clubId === c.id);
          return (
            <div key={c.id} className="rounded-lg border p-3">
              <ClubChip clubId={c.id} />
              <ul className="mt-2 space-y-1 text-sm">
                {rows.map((r) => (
                  <li key={r.seriesId} className="flex justify-between gap-2">
                    <span className="truncate">{r.name}</span>
                    <span className="tabular-nums text-muted-foreground">{weight(r.weight100)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 border-t pt-1 text-right text-xs font-semibold tabular-nums">{weight(rows.reduce((s, r) => s + r.weight100, 0))}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

// ───────────────────────── Handover wizard ─────────────────────────

const STAFF: Role[] = ["admin", "finance", "fic"];
const STEPS = ["Review open items", "Name new holders", "Close tenure"];

function Wizard({ active, next, onClose }: { active: Tenure; next?: Tenure; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  return (
    <Card className="mb-6 border-primary/50">
      <CardHeader>
        <CardTitle>Handover: {active.label} → {next?.label ?? "next tenure"}</CardTitle>
        <ol className="mt-2 grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className={cn("rounded-lg border p-2 text-center text-xs font-medium sm:text-sm", i < step || done ? "border-emerald-500/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200" : i === step ? "border-primary bg-primary/5 ring-1 ring-primary" : "text-muted-foreground")}>
              <span className="block text-[10px] tracking-wide uppercase opacity-70">Step {i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </CardHeader>
      <CardContent>
        {done ? (
          <div className="flex flex-col items-start gap-3">
            <p className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
              <CircleCheck className="size-5" /> {active.label} is closed. {next?.label} is now active.
            </p>
            <p className="text-sm text-muted-foreground">Old role assignments show as Ended in Users & roles and on each person&apos;s profile. The rest of the demo keeps showing {active.label} data; use Reset demo data to start over.</p>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/tenures">Public tenures page</Link>
              </Button>
              <Button size="sm" variant="ghost" onClick={onClose}>
                Close wizard
              </Button>
            </div>
          </div>
        ) : step === 0 ? (
          <Review next={next} onNext={() => setStep(1)} onCancel={onClose} />
        ) : step === 1 ? (
          next ? <Holders active={active} next={next} onBack={() => setStep(0)} onNext={() => setStep(2)} /> : <p className="text-sm">There is no upcoming tenure to hand over to.</p>
        ) : (
          <CloseStep active={active} next={next} onBack={() => setStep(1)} onDone={() => setDone(true)} />
        )}
      </CardContent>
    </Card>
  );
}

function Review({ next, onNext, onCancel }: { next?: Tenure; onNext: () => void; onCancel: () => void }) {
  const s = useDemo((st) => st);
  const items = [
    { label: "Submissions waiting for approval", n: s.submissions.filter((x) => x.status === "pending").length, href: "/app/approvals" },
    { label: "Bills not yet released", n: s.bills.filter((b) => ["submitted", "approved", "ready_for_release"].includes(b.status)).length, href: "/app/approvals?tab=bills" },
    { label: "Items out on loan or requested", n: s.borrowRequests.filter((b) => ["requested", "approved", "handed_over"].includes(b.status)).length, href: "/app/inventory" },
    { label: "Open issue rooms", n: s.rooms.filter((r) => r.status === "open").length, href: "/app/rooms" },
    { label: "Competitions not yet final", n: s.competitions.filter((c) => ["scheduled", "live", "results_pending"].includes(c.status)).length, href: "/competitions" },
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Anything still open carries over to the new office-bearers. Clear what you can first.</p>
      <ul className="divide-y rounded-lg border">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-3 p-3 text-sm">
            {i.n ? <TriangleAlert className="size-4 text-bronze" /> : <CircleCheck className="size-4 text-emerald-600" />}
            <span className="flex-1">{i.label}</span>
            <Link href={i.href} className="font-semibold tabular-nums hover:underline">
              {i.n}
            </Link>
          </li>
        ))}
        <li className="flex items-center gap-3 p-3 text-sm">
          {next?.setupAt ? <CircleCheck className="size-4 text-emerald-600" /> : <TriangleAlert className="size-4 text-bronze" />}
          <span className="flex-1">{next ? `${next.label} set up with a draft allocation` : "No upcoming tenure"}</span>
          <span className="font-semibold">{next?.setupAt ? "Yes" : "Not yet"}</span>
        </li>
      </ul>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onNext}>
          Next <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function Holders({ active, next, onBack, onNext }: { active: Tenure; next: Tenure; onBack: () => void; onNext: () => void }) {
  const users = useDemo((s) => s.users);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const assignments = useDemo((s) => s.roleAssignments);
  const plan = useDemo((s) => s.planHandover);
  const posts = useMemo(() => assignments.filter((a) => a.tenureId === active.id && a.status === "active"), [assignments, active.id]);
  const planned = assignments.filter((a) => a.tenureId === next.id && a.status === "upcoming");
  const [picks, setPicks] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      posts.map((p) => {
        const prev = planned.find((x) => x.role === p.role && x.clubId === p.clubId && x.hostelId === p.hostelId);
        return [p.id, prev?.userId ?? (STAFF.includes(p.role) ? p.userId : "")];
      }),
    ),
  );
  const candidates = users.filter((u) => u.kerberos).map((u) => ({ value: u.id, label: u.name }));
  const scope = (a: RoleAssignment) => (a.clubId ? clubs.find((c) => c.id === a.clubId)?.name : a.hostelId ? hostels.find((h) => h.id === a.hostelId)?.name : "");

  const suggest = () => {
    const pool = ["u-member", "u-member-2", "u-member-3", ...users.filter((u) => ["club_secy", "hostel_secy", "dgsec"].includes(u.role)).map((u) => u.id)];
    const used = new Set(Object.values(picks).filter(Boolean));
    const out = { ...picks };
    for (const p of posts) {
      if (out[p.id]) continue;
      const pick = p.role === "gsec" && !used.has("u-dgsec") ? "u-dgsec" : pool.find((id) => id !== p.userId && !used.has(id)) ?? pool.find((id) => id !== p.userId)!;
      out[p.id] = pick;
      used.add(pick);
    }
    setPicks(out);
  };

  const save = () => {
    const chosen = posts.filter((p) => picks[p.id]).map((p) => ({ role: p.role, clubId: p.clubId, hostelId: p.hostelId, userId: picks[p.id] }));
    plan(next.id, chosen);
    toast.success(`${chosen.length} office-bearers named for ${next.label}`, { description: "They've been notified. Roles start when this tenure closes." });
    onNext();
  };
  const vacant = posts.filter((p) => !picks[p.id]).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm text-muted-foreground">Staff roles carry over by default. Pick successors for the student posts.</p>
        <Button size="sm" variant="outline" onClick={suggest}>
          <Sparkles /> Suggest successors
        </Button>
      </div>
      <ul className="divide-y rounded-lg border">
        {posts.map((p) => (
          <li key={p.id} className="grid gap-2 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_14rem] sm:items-center">
            <span className="font-medium">
              {ROLE_SHORT[p.role]}
              {scope(p) && <span className="text-muted-foreground"> · {scope(p)}</span>}
            </span>
            <span className="text-muted-foreground">now: {users.find((u) => u.id === p.userId)?.name}</span>
            <FilterSelect label={`Successor for ${ROLE_SHORT[p.role]} ${scope(p)}`} value={picks[p.id] || "none"} onChange={(v) => setPicks({ ...picks, [p.id]: v === "none" ? "" : v })} options={[{ value: "none", label: "Leave vacant" }, ...candidates]} className="w-full" />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <span className="text-sm text-muted-foreground">{vacant ? `${vacant} left vacant` : "All posts filled"}</span>
        <Button onClick={save}>
          Save and continue <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

function CloseStep({ active, next, onBack, onDone }: { active: Tenure; next?: Tenure; onBack: () => void; onDone: () => void }) {
  const close = useDemo((s) => s.closeTenure);
  const hostels = useDemo((s) => s.hostels);
  const standings = useBrcaStandings();
  const ending = useDemo((s) => s.roleAssignments.filter((r) => r.tenureId === active.id && r.status === "active").length);
  const starting = useDemo((s) => s.roleAssignments.filter((r) => r.tenureId === next?.id && r.status === "upcoming").length);
  const [ack, setAck] = useState(false);
  const top = standings.slice(0, 3);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {top.map((r) => (
          <div key={r.hostelId} className={cn("rounded-lg border p-3", r.rank === 1 && "border-amber bg-amber/10")}>
            <p className="text-xs text-muted-foreground">#{r.rank}</p>
            <p className="font-semibold">{hostels.find((h) => h.id === r.hostelId)?.name}</p>
            <p className="text-sm tabular-nums">{pts(r.total)} pts</p>
          </div>
        ))}
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Final standings for {active.label} are frozen as shown above.</li>
        <li>{ending} current role assignments end.</li>
        <li>
          {starting} new assignments for {next?.label} become active.
        </li>
      </ul>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} className="mt-0.5" /> I understand this can&apos;t be undone.
      </label>
      <div className="flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <Button
          variant="destructive"
          disabled={!ack}
          onClick={() => {
            close(active.id);
            toast.success(`${active.label} closed`, { description: `${next?.label ?? "The next tenure"} is now active.` });
            onDone();
          }}
        >
          <Flag /> Close {active.label}
        </Button>
      </div>
    </div>
  );
}

// ───────────────────────── Corrections ─────────────────────────

function Corrections() {
  const user = useCurrentUser();
  const comps = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const [editing, setEditing] = useState<Competition | null>(null);
  const finals = comps.filter((c) => c.status === "final").sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const allowed = can(user, "correction.make");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FilePenLine className="size-4" /> Corrections after Final
        </CardTitle>
        <CardDescription>A correction needs a reason, creates a new results version and a new standings snapshot hash, and is logged.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {finals.map((c) => {
            const r = results[c.id];
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                <ClubChip clubId={c.clubId} />
                <Link href={`/competitions/${c.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {c.name}
                </Link>
                <span className="text-xs text-muted-foreground">v{r?.version ?? 1}</span>
                {r?.correctionReason && <ToneBadge tone="amber">Corrected</ToneBadge>}
                {allowed && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                    Correct
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
      {editing && <CorrectionDialog key={editing.id} comp={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}
