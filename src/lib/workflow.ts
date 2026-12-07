// Approval engine (KT §4). Pure functions with no store imports: the approval drawer uses them
// to preview a submission, and the store calls the same `applySubmission` when it is approved,
// so the preview and the real outcome can't drift apart.

import type {
  CompResult,
  Competition,
  CompStatus,
  Config,
  DiffRow,
  ID,
  ResultEntry,
  StandingsSnapshot,
  Submission,
} from "@/types";
import { brcaStandings, CLUB_TOTAL, impactPreview, ordinal, totalsOf, type ImpactLine, type TrophyRow } from "./scoring";
import { fmtDateTime, weight } from "./format";
import { fakeSha256 } from "./hash";

export interface WorkData {
  competitions: Competition[];
  results: Record<ID, CompResult>;
}

export interface Ctx {
  at: string; // ISO time of the decision
  by: ID; // approver
}

// ───────────────────────── Weights ─────────────────────────

/** Comps that have been held (or are being held): their weights stay put when making room. */
export const isHeld = (c: Competition) => ["live", "results_pending", "final"].includes(c.status);

/** Largest-remainder scaling of `weights` so they sum to exactly `total`. */
export function scaleTo(weights: Record<ID, number>, total: number): Record<ID, number> {
  const ids = Object.keys(weights);
  if (ids.length === 0) return {};
  const sum = ids.reduce((s, id) => s + weights[id], 0);
  if (sum === 0) {
    const base = Math.floor(total / ids.length);
    let rem = total - base * ids.length;
    return Object.fromEntries(ids.map((id) => [id, base + (rem-- > 0 ? 1 : 0)]));
  }
  const raw = ids.map((id) => ({ id, floor: Math.floor((weights[id] * total) / sum), rem: (weights[id] * total) % sum }));
  let left = total - raw.reduce((s, r) => s + r.floor, 0);
  const order = [...raw].sort((a, b) => b.rem - a.rem || a.id.localeCompare(b.id));
  const bonus = new Set<ID>();
  for (const r of order) {
    if (left-- <= 0) break;
    bonus.add(r.id);
  }
  return Object.fromEntries(raw.map((r) => [r.id, r.floor + (bonus.has(r.id) ? 1 : 0)]));
}

/** Club comps that count towards the 100 (everything except drafts and cancelled). */
export function countedComps(comps: Competition[], clubId: ID): Competition[] {
  return comps.filter((c) => c.clubId === clubId && c.status !== "cancelled" && c.status !== "draft");
}

/** Most points a new comp can take: everything not already locked in by held comps. */
export function maxNewWeight(comps: Competition[], clubId: ID): number {
  return CLUB_TOTAL - countedComps(comps, clubId).filter(isHeld).reduce((s, c) => s + c.weight100, 0);
}

/**
 * Weights after adding a new comp worth `newWeight`: held comps keep their points, comps not yet
 * held are scaled down proportionally so the club still totals exactly 100.
 */
export function makeRoom(comps: Competition[], clubId: ID, newId: ID, newWeight: number): Record<ID, number> {
  const counted = countedComps(comps, clubId).filter((c) => c.id !== newId);
  const held = counted.filter(isHeld);
  const open = counted.filter((c) => !isHeld(c));
  const heldSum = held.reduce((s, c) => s + c.weight100, 0);
  const room = Math.max(0, CLUB_TOTAL - heldSum - newWeight);
  return {
    ...Object.fromEntries(held.map((c) => [c.id, c.weight100])),
    ...scaleTo(Object.fromEntries(open.map((c) => [c.id, c.weight100])), room),
    [newId]: newWeight,
  };
}

export function clubWeights(comps: Competition[], clubId: ID): Record<ID, number> {
  return Object.fromEntries(countedComps(comps, clubId).map((c) => [c.id, c.weight100]));
}

// ───────────────────────── Applying a submission ─────────────────────────

/** Deep copy that also works on Immer drafts and frozen state. */
export const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function setWeights(comps: Competition[], weights: Record<ID, number>) {
  for (const c of comps) if (weights[c.id] !== undefined) c.weight100 = weights[c.id];
}

/** Returns a new WorkData with the submission applied. Never mutates `d`. */
export function applySubmission(d: WorkData, sub: Submission, ctx: Ctx): WorkData {
  const competitions: Competition[] = clone(d.competitions);
  const results: Record<ID, CompResult> = { ...d.results };
  const data = sub.data;
  const comp = (id: ID) => competitions.find((c) => c.id === id);

  switch (data.kind) {
    case "comp_create": {
      let c = comp(data.comp.id);
      if (!c) {
        c = clone(data.comp);
        competitions.push(c);
      }
      c.status = "scheduled";
      setWeights(competitions, makeRoom(competitions, c.clubId, c.id, data.comp.weight100));
      break;
    }
    case "comp_edit": {
      const c = comp(data.compId);
      if (c) {
        Object.assign(c, data.changes);
        c.version += 1;
      }
      break;
    }
    case "results":
    case "correction": {
      const c = comp(data.compId);
      if (c) c.status = "final";
      const prev = results[data.compId];
      results[data.compId] = {
        compId: data.compId,
        entries: clone(data.entries),
        version: (prev?.version ?? 0) + 1,
        approvedAt: ctx.at,
        approvedBy: ctx.by,
        correctionReason: data.kind === "correction" ? data.reason : undefined,
      };
      break;
    }
    case "allocation":
      setWeights(competitions, data.weights);
      break;
    case "reallocation": {
      setWeights(competitions, data.weights);
      const c = comp(data.cancelledCompId);
      if (c) {
        c.weight100 = 0;
        c.reallocatedAt = ctx.at;
      }
      break;
    }
    default:
      break;
  }
  return { competitions, results };
}

/** Does approving this kind change the standings (and so need a snapshot)? */
export function changesStandings(sub: Submission, d: WorkData): boolean {
  const data = sub.data;
  if (data.kind === "results" || data.kind === "correction") return true;
  if (data.kind === "allocation" || data.kind === "reallocation" || data.kind === "comp_create") {
    // Only if a final comp's weight moves.
    const after = applySubmission(d, sub, { at: "", by: "" });
    return d.competitions.some((c) => c.status === "final" && after.competitions.find((x) => x.id === c.id)?.weight100 !== c.weight100);
  }
  return false;
}

/** Status to restore when a pending results submission is withdrawn, rejected or returned. */
export function statusAfterClosing(c: Competition, now: number, restore?: CompStatus): CompStatus {
  if (restore) return restore;
  return now >= Date.parse(c.startsAt) && now <= Date.parse(c.endsAt) ? "live" : "scheduled";
}

// ───────────────────────── Standings & snapshots ─────────────────────────

export interface Org {
  clubIds: ID[];
  hostelIds: ID[];
  share: Config["shareTable"];
}

export function standingsOf(d: WorkData, org: Org): TrophyRow[] {
  return brcaStandings(org.clubIds, org.hostelIds, d.competitions, d.results, org.share);
}

export interface Impact {
  before: TrophyRow[];
  after: TrophyRow[];
  lines: ImpactLine[];
}

export function previewImpact(d: WorkData, sub: Submission, org: Org): Impact {
  const before = standingsOf(d, org);
  const after = standingsOf(applySubmission(d, sub, { at: "", by: "" }), org);
  return { before, after, lines: impactPreview(before, after) };
}

/** Next snapshot in the hash chain (same recipe as the fixtures' `buildSnapshots`). */
export function nextSnapshot(prev: StandingsSnapshot[], d: WorkData, org: Org, at: string, reason: string, tenureId: ID): StandingsSnapshot {
  const totals = totalsOf(standingsOf(d, org));
  const last = prev[prev.length - 1]?.hash ?? "";
  return {
    id: `snap-${prev.length + 1}`,
    tenureId,
    at,
    hash: fakeSha256(`${last}|${JSON.stringify(totals)}`),
    reason,
    totals,
  };
}

/** Re-derive every hash from the start: true if nothing was edited after the fact. */
export function verifySnapshotChain(snaps: StandingsSnapshot[]): boolean {
  let last = "";
  for (const s of snaps) {
    if (s.hash !== fakeSha256(`${last}|${JSON.stringify(s.totals)}`)) return false;
    last = s.hash;
  }
  return true;
}

// ───────────────────────── Diffs ─────────────────────────

type Names = (id: ID) => string;

export function showEntry(e?: ResultEntry): string {
  if (!e) return "—";
  if (e.score100 !== undefined) return (e.score100 / 100).toFixed(2);
  return e.position ? ordinal(e.position) : "Participation";
}

export function resultsDiffRows(entries: ResultEntry[], previous: ResultEntry[] | undefined, hostelName: Names): DiffRow[] {
  const prev = Object.fromEntries((previous ?? []).map((e) => [e.hostelId, e]));
  const ids = Array.from(new Set([...entries.map((e) => e.hostelId), ...Object.keys(prev)]));
  const now = Object.fromEntries(entries.map((e) => [e.hostelId, e]));
  return ids.map((id) => ({ field: hostelName(id), before: showEntry(prev[id]), after: now[id] ? showEntry(now[id]) : "—" }));
}

export function weightRows(before: Record<ID, number>, after: Record<ID, number>, compName: Names): DiffRow[] {
  const ids = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return ids.map((id) => ({
    field: compName(id),
    before: before[id] !== undefined ? `${weight(before[id])} pts` : "—",
    after: after[id] !== undefined ? (after[id] === 0 ? "Cancelled (0)" : `${weight(after[id])} pts`) : "—",
  }));
}

const FIELD_LABEL: Partial<Record<keyof Competition, string>> = {
  name: "Name",
  description: "Description",
  rules: "Rules",
  eligibility: "Eligibility",
  venue: "Venue",
  startsAt: "Starts",
  endsAt: "Ends",
  scoringMethod: "Scoring",
  weight100: "Weight",
  onlineEntry: "Online entry",
};

function show(field: keyof Competition, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (field === "startsAt" || field === "endsAt") return fmtDateTime(String(v));
  if (field === "weight100") return `${weight(Number(v))} pts`;
  if (field === "onlineEntry") return v ? "Yes" : "No";
  if (field === "scoringMethod") return v === "normalised" ? "Normalised score" : "By position";
  if (field === "rules" || field === "description") {
    const s = String(v).replace(/\s+/g, " ").trim();
    return s.length > 80 ? `${s.slice(0, 80)}…` : s;
  }
  return String(v);
}

/** Only the fields that actually changed, with dates shown in IST. */
export function compEditRows(before: Competition, changes: Partial<Competition>): DiffRow[] {
  return (Object.keys(changes) as (keyof Competition)[])
    .filter((k) => FIELD_LABEL[k] && JSON.stringify(before[k]) !== JSON.stringify(changes[k]))
    .map((k) => ({ field: FIELD_LABEL[k]!, before: show(k, before[k]), after: show(k, changes[k]) }));
}

export function compCreateRows(c: Competition, weightsBefore: Record<ID, number>, weightsAfter: Record<ID, number>, compName: Names): DiffRow[] {
  const rows: DiffRow[] = (["name", "startsAt", "venue", "scoringMethod", "weight100", "eligibility", "onlineEntry"] as const).map((k) => ({
    field: FIELD_LABEL[k]!,
    before: "—",
    after: show(k, c[k]),
  }));
  const moved = weightRows(weightsBefore, weightsAfter, compName).filter((r) => r.before !== r.after && r.field !== c.name);
  return [...rows, ...moved.map((r) => ({ ...r, field: `${r.field} (weight)` }))];
}

/** Only edited fields between a comp and the form values. */
export function changedFields(before: Competition, after: Partial<Competition>): Partial<Competition> {
  const out: Partial<Competition> = {};
  for (const k of Object.keys(after) as (keyof Competition)[]) {
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) (out as Record<string, unknown>)[k] = after[k];
  }
  return out;
}

// ───────────────────────── Ageing (48 h reminder / 96 h escalation) ─────────────────────────

export type Age = { hours: number; level: "fresh" | "reminded" | "escalated"; nextAt?: number };

export function ageOf(sub: Pick<Submission, "submittedAt" | "status">, now: number, cfg: Config["escalation"]): Age | null {
  if (sub.status !== "pending" || !sub.submittedAt) return null;
  const start = Date.parse(sub.submittedAt);
  const hours = Math.floor((now - start) / 3_600_000);
  if (hours >= cfg.escalateHours) return { hours, level: "escalated" };
  if (hours >= cfg.remindHours) return { hours, level: "reminded", nextAt: start + cfg.escalateHours * 3_600_000 };
  return { hours, level: "fresh", nextAt: start + cfg.remindHours * 3_600_000 };
}

/** True if a DGSec decision on this submission can still be overridden by GSec. */
export function overridable(sub: Submission): boolean {
  const last = sub.decisions[sub.decisions.length - 1];
  return !!last && last.role === "dgsec" && last.action === "reject" && sub.status === "rejected" && !sub.overriddenByGsec;
}


/** The competition a submission is about, if any. */
export function subCompId(sub: Submission): ID | undefined {
  const d = sub.data;
  if (d.kind === "comp_create") return d.comp.id;
  if (d.kind === "comp_edit" || d.kind === "results" || d.kind === "correction") return d.compId;
  if (d.kind === "reallocation") return d.cancelledCompId;
  return undefined;
}

/** Open = still needs someone to act (draft, pending, or returned to the secretary). */
export const isOpen = (sub: Submission) => ["draft", "pending", "returned"].includes(sub.status);

export const KIND_LABEL: Record<Submission["kind"], string> = {
  comp_create: "New competition",
  comp_edit: "Competition edit",
  results: "Results",
  allocation: "Allocation",
  reallocation: "Reallocation",
  correction: "Correction",
  budget: "Budget",
  writeoff: "Write-off",
};

/**
 * The club's reallocation that still needs work: its comp is cancelled but not yet reallocated,
 * and it isn't pending or approved (draft, returned, rejected or withdrawn). Newest first.
 */
export function unresolvedReallocation(subs: Submission[], comps: Competition[], clubId: ID): Submission | undefined {
  return subs.find(
    (x) =>
      x.data.kind === "reallocation" &&
      x.clubId === clubId &&
      !["pending", "approved"].includes(x.status) &&
      !comps.find((c) => c.id === (x.data as { cancelledCompId: ID }).cancelledCompId)?.reallocatedAt,
  );
}

/**
 * Why a submission can't be approved as it stands, or null if it can. Guards the "club totals
 * exactly 100" rule against stale splits: a weights split saved before the club's competitions
 * changed, or a new comp while a cancelled comp's points are still unallocated.
 */
export function approvalBlocker(sub: Submission, comps: Competition[]): string | null {
  const d = sub.data;
  if (d.kind === "allocation" || d.kind === "reallocation") {
    if (d.kind === "reallocation" && comps.find((c) => c.id === d.cancelledCompId)?.reallocatedAt) return "These points were already reallocated.";
    const now = countedComps(comps, d.clubId).map((c) => c.id).sort();
    const keys = Object.keys(d.weights).sort();
    const total = Object.values(d.weights).reduce((s, w) => s + w, 0);
    if (JSON.stringify(now) !== JSON.stringify(keys) || total !== CLUB_TOTAL)
      return "The club's competitions changed after this split was made, so it no longer adds up to 100. Return it so the secretary can redo the split.";
  }
  if (d.kind === "comp_create") {
    const stuck = comps.find((c) => c.clubId === d.comp.clubId && c.status === "cancelled" && c.weight100 > 0 && !c.reallocatedAt);
    if (stuck) return `${stuck.name}'s points still need reallocating. Approve or return that reallocation first.`;
  }
  return null;
}
