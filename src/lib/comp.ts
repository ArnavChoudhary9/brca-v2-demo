// Competition helpers for public pages.
import type { CompResult, Competition, Config, ID } from "@/types";
import { compPoints, ordinal, rankShared } from "./scoring";
import { pts } from "./format";
import { DAY } from "./clock";

/** Drafts are never public. */
export const isPublic = (c: Competition) => c.status !== "draft";

export const byStart = (a: Competition, b: Competition) => Date.parse(a.startsAt) - Date.parse(b.startsAt);

export type DateWindow = "all" | "week" | "upcoming" | "past";

export function inWindow(c: Competition, w: DateWindow, now: number): boolean {
  const t = Date.parse(c.startsAt);
  const end = Date.parse(c.endsAt);
  switch (w) {
    case "week":
      return end >= now - DAY && t <= now + 7 * DAY;
    case "upcoming":
      return end >= now;
    case "past":
      return end < now;
    default:
      return true;
  }
}

export interface ResultRow {
  hostelId: ID;
  /** What the judges gave: a score or a placing. */
  raw: string;
  total: number; // earned points100
  rank: number;
}

/** Display rows for a final competition: raw score/position, earned points, shared rank. */
export function resultRows(comp: Competition, result: CompResult | undefined, share: Config["shareTable"]): ResultRow[] {
  if (!result) return [];
  const p = compPoints(comp, result.entries, share);
  const rows = result.entries.map((e) => ({
    hostelId: e.hostelId,
    raw:
      comp.scoringMethod === "normalised"
        ? pts(e.score100 ?? 0)
        : e.position && e.position > 0
          ? ordinal(e.position)
          : "Participated",
    total: p[e.hostelId] ?? 0,
  }));
  return rankShared(rows);
}

export const METHOD_LABEL: Record<Competition["scoringMethod"], string> = {
  normalised: "Normalised score",
  positions: "By position",
};
