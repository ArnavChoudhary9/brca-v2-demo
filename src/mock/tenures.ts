import type { Tenure } from "@/types";
import { ist } from "@/lib/clock";

// 2025–26 final BRCA Trophy totals (points ×100), kept as a closed record.
const final2526: Record<string, number> = {
  kumaon: 61240,
  girnar: 58975,
  satpura: 57110,
  nilgiri: 49830,
  aravali: 47320,
  kailash: 44105,
  jwalamukhi: 41980,
  udaigiri: 39450,
  vindhyachal: 39450,
  shivalik: 35215,
  himadri: 33870,
  karakoram: 29640,
  zanskar: 27015,
};

export const tenures: Tenure[] = [
  {
    id: "t2526",
    label: "2025–26",
    start: ist("2025-07-15"),
    end: ist("2026-06-30", "23:59"),
    status: "completed",
    winnerHostelId: "kumaon",
    finalTotals: final2526,
  },
  {
    id: "t2627",
    label: "2026–27",
    start: ist("2026-07-15"),
    end: ist("2027-06-30", "23:59"),
    status: "active",
  },
  {
    id: "t2728",
    label: "2027–28",
    start: ist("2027-07-15"),
    end: ist("2028-06-30", "23:59"),
    status: "upcoming",
  },
];

export const ACTIVE_TENURE_ID = "t2627";
