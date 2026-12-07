import type { DiffRow, ResultEntry, Submission } from "@/types";
import { ist } from "@/lib/clock";
import { proposeReallocation, ordinal } from "@/lib/scoring";
import { weight } from "@/lib/format";
import { competitions, rangoliPendingEntries } from "./competitions";
import { hostels } from "./hostels";

const hostelName = (id: string) => hostels.find((h) => h.id === id)?.name ?? id;
const compName = (id: string) => competitions.find((c) => c.id === id)?.name ?? id;

export function resultsDiff(entries: ResultEntry[], previous?: ResultEntry[]): DiffRow[] {
  const prev = Object.fromEntries((previous ?? []).map((e) => [e.hostelId, e]));
  const show = (e?: ResultEntry) =>
    !e ? "—" : e.score100 !== undefined ? (e.score100 / 100).toFixed(2) : e.position ? ordinal(e.position) : "Participation";
  return entries.map((e) => ({ field: hostelName(e.hostelId), before: show(prev[e.hostelId]), after: show(e) }));
}

export function weightsDiff(before: Record<string, number>, after: Record<string, number>): DiffRow[] {
  const ids = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return ids.map((id) => ({
    field: compName(id),
    before: before[id] !== undefined ? `${weight(before[id])} pts` : "—",
    after: after[id] !== undefined ? `${weight(after[id])} pts` : "Cancelled",
  }));
}

const clubWeights = (clubId: string) =>
  Object.fromEntries(competitions.filter((c) => c.clubId === clubId).map((c) => [c.id, c.weight100]));

const dramaticsWeights = clubWeights("dramatics");
const mimeProposal = proposeReallocation(dramaticsWeights, "c-mime");

const pfcBefore = clubWeights("pfc");
const pfcAfter = { "c-short-film": 4000, "c-photo-walk": 2500, "c-photo-story": 3500 };

export const submissions: Submission[] = [
  // Pending: results awaiting approval, 48 h reminder already sent
  {
    id: "sub-rangoli-results",
    kind: "results",
    title: "Results: Rangoli",
    clubId: "finearts",
    submittedBy: "u-finearts",
    createdAt: ist("2026-12-04", "18:40"),
    submittedAt: ist("2026-12-04", "19:00"),
    status: "pending",
    data: { kind: "results", compId: "c-rangoli", entries: rangoliPendingEntries },
    diff: resultsDiff(rangoliPendingEntries),
    decisions: [],
    reminderSentAt: ist("2026-12-06", "19:00"),
  },
  // Pending: allocation change, escalated to GSec after 96 h
  {
    id: "sub-pfc-allocation",
    kind: "allocation",
    title: "Allocation change: PFC",
    clubId: "pfc",
    submittedBy: "u-pfc",
    createdAt: ist("2026-12-03", "13:30"),
    submittedAt: ist("2026-12-03", "14:00"),
    status: "pending",
    data: { kind: "allocation", clubId: "pfc", weights: pfcAfter },
    diff: weightsDiff(pfcBefore, pfcAfter),
    decisions: [],
    reminderSentAt: ist("2026-12-05", "14:00"),
    escalatedAt: ist("2026-12-07", "14:00"),
  },
  // Rejected by DGSec: GSec can override (flow 7)
  {
    id: "sub-duet-edit",
    kind: "comp_edit",
    title: "Edit: Duet Dance (date & venue)",
    clubId: "dance",
    submittedBy: "u-dance",
    createdAt: ist("2026-12-05", "11:45"),
    submittedAt: ist("2026-12-05", "12:00"),
    status: "rejected",
    data: {
      kind: "comp_edit",
      compId: "c-duet",
      changes: { startsAt: ist("2027-01-30", "18:00"), venue: "LHC Auditorium" },
    },
    diff: [
      { field: "Date & time", before: "31 Jan 2027, 5:00 PM", after: "30 Jan 2027, 6:00 PM" },
      { field: "Venue", before: "Dogra Hall", after: "LHC Auditorium" },
    ],
    decisions: [
      {
        byUserId: "u-dgsec",
        role: "dgsec",
        action: "reject",
        at: ist("2026-12-06", "10:30"),
        reason: "LHC Auditorium is booked for a departmental talk on 30 Jan evening. Please pick another venue.",
      },
    ],
  },
  // Draft: system-proposed reallocation after Mime was cancelled (countdown to default)
  {
    id: "sub-mime-reallocation",
    kind: "reallocation",
    title: "Reallocation after cancelling Mime",
    clubId: "dramatics",
    submittedBy: "u-dramatics",
    createdAt: ist("2026-12-03", "11:00"),
    status: "draft",
    data: { kind: "reallocation", clubId: "dramatics", cancelledCompId: "c-mime", weights: mimeProposal },
    diff: weightsDiff(dramaticsWeights, mimeProposal),
    decisions: [],
  },
  // History
  {
    id: "sub-poster-create",
    kind: "comp_create",
    title: "New competition: Poster Making",
    clubId: "finearts",
    submittedBy: "u-finearts",
    createdAt: ist("2026-11-18", "16:00"),
    submittedAt: ist("2026-11-18", "16:10"),
    status: "approved",
    data: { kind: "comp_create", comp: competitions.find((c) => c.id === "c-poster")! },
    diff: [
      { field: "Name", before: "—", after: "Poster Making" },
      { field: "Weight", before: "—", after: "15 pts" },
      { field: "Date", before: "—", after: "10 Jan 2027, 2:00 PM" },
    ],
    decisions: [{ byUserId: "u-dgsec", role: "dgsec", action: "approve", at: ist("2026-11-19", "10:15") }],
  },
  {
    id: "sub-cw-results",
    kind: "results",
    title: "Results: Creative Writing",
    clubId: "literary",
    submittedBy: "u-literary",
    createdAt: ist("2026-11-01", "19:30"),
    submittedAt: ist("2026-11-01", "19:45"),
    status: "approved",
    data: { kind: "results", compId: "c-creative-writing", entries: [] },
    diff: [{ field: "13 hostels", before: "—", after: "Scores entered" }],
    decisions: [{ byUserId: "u-gsec", role: "gsec", action: "approve", at: ist("2026-11-02", "21:00") }],
  },
  {
    id: "sub-bands-edit",
    kind: "comp_edit",
    title: "Edit: Battle of Bands (venue)",
    clubId: "music",
    submittedBy: "u-music",
    createdAt: ist("2026-11-25", "12:00"),
    submittedAt: ist("2026-11-25", "12:05"),
    status: "withdrawn",
    data: { kind: "comp_edit", compId: "c-band-battle", changes: { venue: "Dogra Hall" } },
    diff: [{ field: "Venue", before: "OAT", after: "Dogra Hall" }],
    decisions: [],
  },
  {
    id: "sub-jam-edit",
    kind: "comp_edit",
    title: "Edit: Just A Minute (rules)",
    clubId: "debating",
    submittedBy: "u-debating",
    createdAt: ist("2026-11-28", "17:00"),
    submittedAt: ist("2026-11-28", "17:05"),
    status: "returned",
    data: { kind: "comp_edit", compId: "c-jam", changes: {} },
    diff: [{ field: "Rules", before: "3 rounds", after: "4 rounds + wildcard" }],
    decisions: [
      {
        byUserId: "u-gsec",
        role: "gsec",
        action: "return",
        at: ist("2026-11-29", "11:00"),
        reason: "Please spell out how the wildcard round is scored before I can approve.",
      },
    ],
  },
];
