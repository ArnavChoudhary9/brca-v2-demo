// Builds the full initial demo dataset. The store seeds from this and "Reset demo data" calls it again.

import type {
  Announcement,
  AuditEntry,
  Bill,
  BorrowRequest,
  Budget,
  Club,
  CompResult,
  Competition,
  Config,
  Enrolment,
  Hostel,
  InventoryItem,
  LogBlock,
  Note,
  Notification,
  NotificationPrefs,
  PaidClass,
  Payment,
  RoleAssignment,
  Room,
  RoomMessage,
  StandingsSnapshot,
  StockCheck,
  Submission,
  Tenure,
  User,
} from "@/types";
import { brcaStandings, totalsOf } from "@/lib/scoring";
import { fakeSha256 } from "@/lib/hash";
import { hostels, HOSTEL_IDS } from "./hostels";
import { clubs, CLUB_IDS } from "./clubs";
import { tenures } from "./tenures";
import { config } from "./config";
import { users, roleAssignments } from "./users";
import { competitions, results } from "./competitions";
import { submissions } from "./submissions";
import { budgets, bills } from "./money";
import { inventory, borrowRequests, stockChecks } from "./inventory";
import { paidClasses, payments, enrolments } from "./classes";
import { announcements, notes, rooms, roomMessages } from "./collab";
import { notifications, defaultPrefs } from "./notifications";
import { auditEntries, logBlocks } from "./audit";

export interface DemoData {
  tenures: Tenure[];
  hostels: Hostel[];
  clubs: Club[];
  users: User[];
  roleAssignments: RoleAssignment[];
  competitions: Competition[];
  results: Record<string, CompResult>;
  snapshots: StandingsSnapshot[];
  submissions: Submission[];
  budgets: Budget[];
  bills: Bill[];
  inventory: InventoryItem[];
  borrowRequests: BorrowRequest[];
  stockChecks: StockCheck[];
  paidClasses: PaidClass[];
  payments: Payment[];
  enrolments: Enrolment[];
  notes: Note[];
  rooms: Room[];
  roomMessages: RoomMessage[];
  notifications: Notification[];
  prefs: Record<string, NotificationPrefs>;
  announcements: Announcement[];
  auditEntries: AuditEntry[];
  logBlocks: LogBlock[];
  config: Config;
}

/** One snapshot per approved final, in approval order. */
function buildSnapshots(): StandingsSnapshot[] {
  const ordered = [...results].sort((a, b) => a.approvedAt!.localeCompare(b.approvedAt!));
  const out: StandingsSnapshot[] = [];
  const resultMap: Record<string, CompResult> = {};
  for (const r of ordered) {
    resultMap[r.compId] = r;
    const comps = competitions.filter((c) => resultMap[c.id]);
    const totals = totalsOf(brcaStandings(CLUB_IDS, HOSTEL_IDS, comps, resultMap, config.shareTable));
    const prev = out[out.length - 1]?.hash ?? "";
    const comp = competitions.find((c) => c.id === r.compId)!;
    out.push({
      id: `snap-${out.length + 1}`,
      tenureId: "t2627",
      at: r.approvedAt!,
      hash: fakeSha256(`${prev}|${JSON.stringify(totals)}`),
      reason: `Results approved: ${comp.name}`,
      totals,
    });
  }
  return out;
}

export function createSeed(): DemoData {
  const data: DemoData = {
    tenures,
    hostels,
    clubs,
    users,
    roleAssignments,
    competitions,
    results: Object.fromEntries(results.map((r) => [r.compId, r])),
    snapshots: buildSnapshots(),
    submissions,
    budgets,
    bills,
    inventory,
    borrowRequests,
    stockChecks,
    paidClasses,
    payments,
    enrolments,
    notes,
    rooms,
    roomMessages,
    notifications,
    prefs: Object.fromEntries(users.map((u) => [u.id, defaultPrefs()])),
    announcements,
    auditEntries,
    logBlocks,
    config,
  };
  // Deep copy so store mutations never touch the module-level fixtures.
  return structuredClone(data);
}

export { PUBLIC_USER_ID } from "./users";
export { ACTIVE_TENURE_ID } from "./tenures";
