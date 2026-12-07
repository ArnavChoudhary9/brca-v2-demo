// Scoring rules (KT §4). All maths in integers ×100: no float drift.
//   - Each club trophy = 100 points (10000 in ×100 units), split across its comps.
//   - Normalised:  earned = round_half_up(score / topScore × weight)
//   - Positions:   earned = weight × share%   (share table from config)
//   - Club standings = sum of earned points per hostel in the club's comps.
//   - BRCA Trophy = sum of club points per hostel.
//   - Shared ranks: 1, 2, 2, 4.

import type { CompResult, Competition, Config, ID, ResultEntry } from "@/types";

export const CLUB_TOTAL = 10000; // 100 points ×100

/** round_half_up(n / d) for non-negative integers, exact via BigInt. */
export function divRoundHalfUp(n: number, d: number): number {
  if (d === 0) return 0;
  const N = BigInt(n);
  const D = BigInt(d);
  const TWO = BigInt(2);
  return Number((TWO * N + D) / (TWO * D));
}

export function shareFor(position: number | undefined, share: Config["shareTable"]): number {
  switch (position) {
    case 1:
      return share.first;
    case 2:
      return share.second;
    case 3:
      return share.third;
    case 4:
      return share.fourth;
    case 0:
      return share.participation;
    default:
      return 0;
  }
}

/** Earned points100 per hostel for one competition. */
export function compPoints(
  comp: Pick<Competition, "scoringMethod" | "weight100">,
  entries: ResultEntry[],
  share: Config["shareTable"],
): Record<ID, number> {
  const out: Record<ID, number> = {};
  if (comp.scoringMethod === "normalised") {
    const top = Math.max(0, ...entries.map((e) => e.score100 ?? 0));
    for (const e of entries) {
      out[e.hostelId] = top > 0 ? divRoundHalfUp((e.score100 ?? 0) * comp.weight100, top) : 0;
    }
  } else {
    for (const e of entries) {
      out[e.hostelId] = divRoundHalfUp(comp.weight100 * shareFor(e.position, share), 100);
    }
  }
  return out;
}

export interface RankedRow {
  hostelId: ID;
  total: number;
  rank: number;
}

/** Sort by total desc and assign shared ranks (1, 2, 2, 4). Ties keep a stable order by name/id. */
export function rankShared<T extends { hostelId: ID; total: number }>(
  rows: T[],
  tieBreak: (a: T, b: T) => number = (a, b) => a.hostelId.localeCompare(b.hostelId),
): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.total - a.total || tieBreak(a, b));
  let lastTotal: number | null = null;
  let lastRank = 0;
  return sorted.map((r, i) => {
    const rank = r.total === lastTotal ? lastRank : i + 1;
    lastTotal = r.total;
    lastRank = rank;
    return { ...r, rank };
  });
}

/** Ranks for plain totals, e.g. rankTotals([50, 40, 40, 30]) -> [1, 2, 2, 4]. */
export function rankTotals(totals: number[]): number[] {
  return rankShared(totals.map((t, i) => ({ hostelId: String(i).padStart(4, "0"), total: t }))).map(
    (r) => r.rank,
  );
}

export interface ClubStandingRow extends RankedRow {
  perComp: Record<ID, number>;
}

export function clubStandings(
  clubId: ID,
  hostelIds: ID[],
  comps: Competition[],
  results: Record<ID, CompResult>,
  share: Config["shareTable"],
): ClubStandingRow[] {
  const rows: Record<ID, ClubStandingRow> = {};
  for (const h of hostelIds) rows[h] = { hostelId: h, total: 0, rank: 0, perComp: {} };
  for (const c of comps) {
    if (c.clubId !== clubId || c.status !== "final") continue;
    const r = results[c.id];
    if (!r) continue;
    const p = compPoints(c, r.entries, share);
    for (const [h, v] of Object.entries(p)) {
      if (!rows[h]) continue;
      rows[h].perComp[c.id] = v;
      rows[h].total += v;
    }
  }
  return rankShared(Object.values(rows));
}

export interface TrophyRow extends RankedRow {
  perClub: Record<ID, number>;
}

export function brcaStandings(
  clubIds: ID[],
  hostelIds: ID[],
  comps: Competition[],
  results: Record<ID, CompResult>,
  share: Config["shareTable"],
): TrophyRow[] {
  const rows: Record<ID, TrophyRow> = {};
  for (const h of hostelIds) rows[h] = { hostelId: h, total: 0, rank: 0, perClub: {} };
  for (const clubId of clubIds) {
    for (const r of clubStandings(clubId, hostelIds, comps, results, share)) {
      rows[r.hostelId].perClub[clubId] = r.total;
      rows[r.hostelId].total += r.total;
    }
  }
  return rankShared(Object.values(rows));
}

export function totalsOf(rows: RankedRow[]): Record<ID, number> {
  return Object.fromEntries(rows.map((r) => [r.hostelId, r.total]));
}

/**
 * When a comp is cancelled, split its weight across the club's remaining comps in proportion
 * to their current weights. Largest-remainder rounding keeps the club total exactly 10000.
 * Returns the new weights for the remaining comps (the cancelled comp is dropped).
 */
export function proposeReallocation(weights: Record<ID, number>, cancelledId: ID): Record<ID, number> {
  const freed = weights[cancelledId] ?? 0;
  const rest = Object.entries(weights).filter(([id]) => id !== cancelledId);
  const restSum = rest.reduce((s, [, w]) => s + w, 0);
  const total = restSum + freed;
  if (rest.length === 0) return {};
  if (restSum === 0) {
    // spread evenly
    const base = Math.floor(total / rest.length);
    let rem = total - base * rest.length;
    return Object.fromEntries(rest.map(([id]) => [id, base + (rem-- > 0 ? 1 : 0)]));
  }
  const raw = rest.map(([id, w]) => {
    const exactNum = w * total; // new weight = w * total / restSum
    return { id, floor: Math.floor(exactNum / restSum), rem: exactNum % restSum };
  });
  let left = total - raw.reduce((s, r) => s + r.floor, 0);
  const order = [...raw].sort((a, b) => b.rem - a.rem || a.id.localeCompare(b.id));
  const bonus = new Set<ID>();
  for (const r of order) {
    if (left <= 0) break;
    bonus.add(r.id);
    left--;
  }
  return Object.fromEntries(raw.map((r) => [r.id, r.floor + (bonus.has(r.id) ? 1 : 0)]));
}

export function sumWeights(weights: Record<ID, number>): number {
  return Object.values(weights).reduce((s, w) => s + w, 0);
}

export interface ImpactLine {
  hostelId: ID;
  fromRank: number;
  toRank: number;
  delta: number; // points100 change
}

/** Which hostels change rank or points between two rankings. */
export function impactPreview(before: RankedRow[], after: RankedRow[]): ImpactLine[] {
  const b = Object.fromEntries(before.map((r) => [r.hostelId, r]));
  return after
    .map((a) => ({
      hostelId: a.hostelId,
      fromRank: b[a.hostelId]?.rank ?? 0,
      toRank: a.rank,
      delta: a.total - (b[a.hostelId]?.total ?? 0),
    }))
    .filter((l) => l.fromRank !== l.toRank || l.delta !== 0)
    .sort((x, y) => x.toRank - y.toRank);
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
