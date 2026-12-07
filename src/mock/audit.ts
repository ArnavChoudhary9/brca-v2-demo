import type { AuditEntry, LogBlock, Role } from "@/types";
import { DEMO_NOW_MS, HOUR, ist } from "@/lib/clock";
import { fakeSha256 } from "@/lib/hash";
import { inr } from "@/lib/format";
import { results, competitions } from "./competitions";
import { submissions } from "./submissions";
import { roleAssignments, users } from "./users";
import { rooms } from "./collab";
import { bills, budgets } from "./money";

type Raw = Omit<AuditEntry, "id" | "blockNo">;

const roleOf = (id: string): Role => users.find((u) => u.id === id)?.role ?? "public";
const compName = (id: string) => competitions.find((c) => c.id === id)?.name ?? id;

const VERB = { approve: "Approved", reject: "Rejected", return: "Returned", override: "Overrode" } as const;

const raw: Raw[] = [];

// Tenure setup
raw.push({ at: ist("2026-07-15", "10:00"), actorId: "u-gsec", role: "gsec", action: "tenure.activate", resourceType: "tenure", resourceId: "t2627", summary: "Activated tenure 2026–27", before: "Upcoming", after: "Active" });
for (const ra of roleAssignments.slice(0, 8)) {
  raw.push({ at: ist("2026-07-15", "11:00"), actorId: "u-admin-a", role: "admin", action: "role.assign", resourceType: "user", resourceId: ra.userId, summary: `Assigned ${ra.role} to ${users.find((u) => u.id === ra.userId)?.name}` });
}
for (const b of budgets) {
  raw.push({ at: ist("2026-07-20", "12:00"), actorId: "u-fin-a", role: "finance", action: "budget.set", resourceType: "budget", resourceId: b.id, summary: `Set ${b.clubId} budget`, before: "₹0", after: inr(b.allocated) });
}
raw.push({ at: ist("2026-07-21", "10:00"), actorId: "u-admin-a", role: "admin", action: "config.update", resourceType: "config", resourceId: "bill-tiers", summary: "Set bill approval tiers", before: "—", after: "≤₹5,000 / ≤₹25,000 / above" });

// Results approvals
for (const r of results) {
  raw.push({ at: r.approvedAt!, actorId: "u-gsec", role: "gsec", action: "results.approve", resourceType: "competition", resourceId: r.compId, summary: `Approved results: ${compName(r.compId)}`, before: "Results pending", after: "Final" });
}

// Bills
for (const b of bills) {
  for (const a of b.approvals) {
    raw.push({ at: a.at, actorId: a.byUserId, role: a.role, action: `bill.${a.action}`, resourceType: "bill", resourceId: b.id, summary: `${a.action === "approve" ? "Approved" : a.action === "reject" ? "Rejected" : "Returned"} ${b.number} (${a.step.replace("_", " ")})`, before: "Submitted", after: a.action });
  }
  if (b.release) {
    raw.push({ at: b.release.initiatedAt, actorId: b.release.initiatedBy, role: "finance", action: "release.initiate", resourceType: "bill", resourceId: b.id, summary: `Initiated release of ${b.number} (${inr(b.amount)})` });
    if (b.release.confirmedAt) {
      raw.push({ at: b.release.confirmedAt, actorId: b.release.confirmedBy!, role: "finance", action: "release.confirm", resourceType: "bill", resourceId: b.id, summary: `Confirmed release of ${b.number}, UTR ${b.release.utr}`, before: "Ready for release", after: "Released" });
    }
  }
}

// Submissions
for (const s of submissions) {
  for (const d of s.decisions) {
    raw.push({ at: d.at, actorId: d.byUserId, role: d.role, action: `submission.${d.action}`, resourceType: "submission", resourceId: s.id, summary: `${VERB[d.action]}: ${s.title}`, before: "Pending", after: d.action });
  }
}
raw.push({ at: ist("2026-12-03", "11:00"), actorId: "u-dramatics", role: "club_secy", action: "competition.cancel", resourceType: "competition", resourceId: "c-mime", summary: "Cancelled Mime (venue unavailable)", before: "Scheduled", after: "Cancelled" });

// Rooms
for (const r of rooms.filter((x) => x.status === "closed")) {
  raw.push({ at: r.closedAt!, actorId: r.closedBy!, role: roleOf(r.closedBy!), action: "room.close", resourceType: "room", resourceId: r.id, summary: `Closed room "${r.title}"` });
}

// Inventory & misc
raw.push({ at: ist("2026-08-03", "10:00"), actorId: "u-admin-b", role: "admin", action: "stockcheck.start", resourceType: "stockcheck", resourceId: "sc-monsoon-26", summary: "Started Monsoon 2026 stock check" });
raw.push({ at: ist("2026-08-05", "17:00"), actorId: "u-admin-b", role: "admin", action: "stockcheck.complete", resourceType: "stockcheck", resourceId: "sc-monsoon-26", summary: "Completed Monsoon 2026 stock check: 42/42 present" });
raw.push({ at: ist("2026-11-25", "16:00"), actorId: "u-music", role: "club_secy", action: "borrow.handover", resourceType: "item", resourceId: "inv-dhol", summary: "Handed over Punjabi dhol to Kumaon (Fair)" });
raw.push({ at: ist("2026-12-03", "17:00"), actorId: "u-pfc", role: "club_secy", action: "borrow.handover", resourceType: "item", resourceId: "inv-canon-r6", summary: "Handed over Canon EOS R6 to Girnar (Good)" });

raw.sort((a, b) => a.at.localeCompare(b.at));

// Entries before the last sealed block's cut-off go into 8 sealed blocks; later ones stay in the open block.
const CUTOFF = DEMO_NOW_MS - 2.5 * HOUR; // 15:30 IST
const sealedRaw = raw.filter((r) => Date.parse(r.at) <= CUTOFF);
const openRaw = raw.filter((r) => Date.parse(r.at) > CUTOFF);

const BLOCKS = 8;
const per = Math.ceil(sealedRaw.length / BLOCKS);

export const auditEntries: AuditEntry[] = [];
export const logBlocks: LogBlock[] = [];

let prevHash = "0".repeat(64);
for (let b = 0; b < BLOCKS; b++) {
  const chunk = sealedRaw.slice(b * per, (b + 1) * per);
  if (chunk.length === 0) break;
  const no = b + 1;
  const entries = chunk.map((r, i) => ({ ...r, id: `aud-${no}-${i + 1}`, blockNo: no }));
  auditEntries.push(...entries);
  const merkleRoot = fakeSha256(entries.map((e) => `${e.id}|${e.at}|${e.action}|${e.resourceId}`).join(","));
  const isLast = b === BLOCKS - 1 || (b + 1) * per >= sealedRaw.length;
  const sealedAt = isLast
    ? new Date(CUTOFF).toISOString()
    : new Date(Date.parse(chunk[chunk.length - 1].at) + 30 * 60_000).toISOString();
  const anchoredAt = isLast
    ? new Date(DEMO_NOW_MS - 2 * HOUR).toISOString()
    : new Date(Date.parse(sealedAt) + HOUR).toISOString();
  const hash = fakeSha256(`${prevHash}${merkleRoot}${no}`);
  logBlocks.push({ no, sealedAt, entryCount: entries.length, merkleRoot, prevHash, hash, anchoredAt });
  prevHash = hash;
}

const openNo = logBlocks.length + 1;
auditEntries.push(...openRaw.map((r, i) => ({ ...r, id: `aud-${openNo}-${i + 1}`, blockNo: openNo })));
logBlocks.push({
  no: openNo,
  entryCount: openRaw.length,
  merkleRoot: "",
  prevHash,
  hash: "",
});
