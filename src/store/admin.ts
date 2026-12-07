// Phase 7 + 8 actions: paid classes, role assignments, config, tenures/handover, corrections.
// Each function runs inside `set` on the Immer draft and goes through `emit()`.

import { current } from "immer";
import type { Config, ID, PaidClass, ResultEntry, Role, RoleAssignment, Submission } from "@/types";
import { ACTIVE_TENURE_ID } from "@/mock";
import { demoNow } from "@/lib/clock";
import { fakeId } from "@/lib/hash";
import { inr } from "@/lib/format";
import { ROLE_SHORT } from "@/lib/can";
import { applySubmission, nextSnapshot, scaleTo, standingsOf, type Org } from "@/lib/workflow";
import { CLUB_TOTAL, rankShared } from "@/lib/scoring";
import { seatsLeft } from "@/lib/classes";
import { blockHash, merkleOf } from "@/lib/integrity";
import { emit, type DemoState } from "./index";
import { usersWithRole } from "./workflow";

const me = (s: DemoState) => s.users.find((u) => u.id === s.currentUserId);
const nowIso = (s: DemoState) => new Date(demoNow(s.tick)).toISOString();
const org = (s: DemoState): Org => ({ clubIds: s.clubs.map((c) => c.id), hostelIds: s.hostels.map((h) => h.id), share: s.config.shareTable });

// ───────────────────────── Paid classes ─────────────────────────

/** Fake Razorpay capture: payment + enrolment. Returns the receipt id. */
export function enrolInClass(s: DemoState, classId: ID, method: "upi" | "card"): ID | null {
  const cls = s.paidClasses.find((c) => c.id === classId);
  const user = me(s);
  if (!cls || !user || seatsLeft(s.enrolments, cls) <= 0) return null;
  const n = s.seq++;
  const receipt = `rcpt-${2700 + n}`;
  const at = emit(
    s,
    { action: "class.payment_captured", resourceType: "payment", resourceId: receipt, summary: `${user.name} paid ${inr(cls.fee)} for ${cls.title} (${method.toUpperCase()})` },
    [
      { userIds: [user.id], kind: "my_items", title: `Enrolled: ${cls.title}`, body: `Payment of ${inr(cls.fee)} received. Receipt ${receipt}.`, href: `/classes/success?receipt=${receipt}` },
      { userIds: usersWithRole(s, "finance"), kind: "affects_me", title: `Class payment: ${inr(cls.fee)}`, body: `${user.name} · ${cls.title}`, href: "/app/finance/collections" },
    ],
  );
  s.payments.unshift({
    id: receipt,
    razorpayId: fakeId("pay_", `${receipt}-${s.tick}`),
    classId,
    userId: user.id,
    payerName: user.name,
    payerEmail: user.email,
    amount: cls.fee,
    method,
    status: "captured",
    at,
  });
  s.enrolments.unshift({ id: `enr-new-${n}`, classId, userId: user.id, name: user.name, email: user.email, paymentId: receipt, at });
  return receipt;
}

export function refundPayment(s: DemoState, paymentId: ID) {
  const p = s.payments.find((x) => x.id === paymentId);
  if (!p || p.status !== "captured") return;
  const cls = s.paidClasses.find((c) => c.id === p.classId);
  emit(
    s,
    { action: "class.refund", resourceType: "payment", resourceId: p.id, summary: `Refunded ${inr(p.amount)} to ${p.payerName} (${cls?.title})`, before: "Captured", after: "Refunded" },
    p.userId ? [{ userIds: [p.userId], kind: "my_items", title: `Refund issued: ${cls?.title}`, body: `${inr(p.amount)} will reach your account in 5–7 days.`, href: "/me" }] : [],
  );
  p.status = "refunded";
  s.enrolments = s.enrolments.filter((e) => e.paymentId !== p.id);
}

export type ClassInput = Omit<PaidClass, "id">;

export function saveClass(s: DemoState, input: ClassInput, id?: ID): ID {
  const existing = id ? s.paidClasses.find((c) => c.id === id) : undefined;
  if (existing) {
    Object.assign(existing, input);
    emit(s, { action: "class.update", resourceType: "class", resourceId: existing.id, summary: `Updated class ${input.title}` });
    return existing.id;
  }
  const newId = `cls-new-${s.seq++}`;
  s.paidClasses.push({ id: newId, ...input });
  emit(s, { action: "class.create", resourceType: "class", resourceId: newId, summary: `Created class ${input.title} (${inr(input.fee)})` });
  return newId;
}

// ───────────────────────── Users & roles ─────────────────────────

export interface AssignInput {
  userId: ID;
  role: Role;
  clubId?: ID;
  hostelId?: ID;
  tenureId: ID;
  start: string;
  end: string;
}

/** Adds a role assignment. The person's demo persona (User.role) is never changed. */
export function assignRole(s: DemoState, a: AssignInput): ID {
  const tenure = s.tenures.find((t) => t.id === a.tenureId);
  const status: RoleAssignment["status"] = tenure?.status === "active" && Date.parse(a.start) <= demoNow(s.tick) ? "active" : "upcoming";
  const id = `ra-new-${s.seq++}`;
  s.roleAssignments.push({ id, ...a, status });
  const who = s.users.find((u) => u.id === a.userId);
  const scope = a.clubId ? s.clubs.find((c) => c.id === a.clubId)?.name : a.hostelId ? s.hostels.find((h) => h.id === a.hostelId)?.name : undefined;
  emit(
    s,
    { action: "role.assign", resourceType: "user", resourceId: a.userId, summary: `Assigned ${ROLE_SHORT[a.role]}${scope ? ` (${scope})` : ""} to ${who?.name} for ${tenure?.label}`, after: status },
    [{ userIds: [a.userId], kind: "security", title: `New role: ${ROLE_SHORT[a.role]}${scope ? `, ${scope}` : ""}`, body: `${tenure?.label} · ${status === "active" ? "active now" : "starts at handover"}`, href: "/me" }],
  );
  return id;
}

export function endAssignment(s: DemoState, id: ID) {
  const ra = s.roleAssignments.find((x) => x.id === id);
  if (!ra || ra.status === "ended") return;
  const who = s.users.find((u) => u.id === ra.userId);
  const at = emit(s, { action: "role.end", resourceType: "user", resourceId: ra.userId, summary: `Ended ${ROLE_SHORT[ra.role]} for ${who?.name}`, before: ra.status, after: "ended" }, [
    { userIds: [ra.userId], kind: "security", title: `Role ended: ${ROLE_SHORT[ra.role]}`, body: "An admin ended this assignment.", href: "/me" },
  ]);
  ra.status = "ended";
  ra.end = at;
}

// ───────────────────────── Config ─────────────────────────

const cfgText = (c: Config) =>
  `Tiers ≤${inr(c.billTiers.tier1Max)} / ≤${inr(c.billTiers.tier2Max)}; reallocation ${c.reallocationDays} d; shares ${c.shareTable.first}/${c.shareTable.second}/${c.shareTable.third}/${c.shareTable.fourth}/${c.shareTable.participation}; remind ${c.escalation.remindHours} h, escalate ${c.escalation.escalateHours} h`;

export function updateConfig(s: DemoState, next: Config) {
  const before = cfgText(current(s).config);
  s.config = next;
  emit(s, { action: "config.update", resourceType: "config", resourceId: "config", summary: "Updated portal settings", before, after: cfgText(next) }, [
    { userIds: usersWithRole(s, "gsec", "fic"), kind: "affects_me", title: "Portal settings changed", body: "Admin updated tiers, scoring or escalation settings.", href: "/app/admin/config" },
  ]);
}

// ───────────────────────── Tenures & handover ─────────────────────────

/** Copy this year's points split into the next tenure as its draft allocation. */
export function setupTenure(s: DemoState, tenureId: ID) {
  const t = s.tenures.find((x) => x.id === tenureId);
  if (!t || t.status !== "upcoming") return;
  const comps = s.competitions.filter((c) => c.tenureId === ACTIVE_TENURE_ID && !["draft", "cancelled"].includes(c.status));
  // A cancelled comp whose points weren't split yet would leave a club short: rescale each club to 100.
  t.draftAllocation = s.clubs.flatMap((club) => {
    const mine = comps.filter((c) => c.clubId === club.id);
    const w = scaleTo(Object.fromEntries(mine.map((c) => [c.id, c.weight100])), CLUB_TOTAL);
    return mine.map((c) => ({ clubId: c.clubId, seriesId: c.seriesId, name: c.name, weight100: w[c.id] }));
  });
  t.setupAt = emit(
    s,
    { action: "tenure.create", resourceType: "tenure", resourceId: t.id, summary: `Set up tenure ${t.label} with last year's allocation as a draft`, after: `${t.draftAllocation.length} competitions` },
    [{ userIds: usersWithRole(s, "club_secy"), kind: "affects_me", title: `Tenure ${t.label} set up`, body: "Your club's allocation was copied from this year as a draft.", href: "/tenures" }],
  );
}

export interface HolderPick {
  role: Role;
  clubId?: ID;
  hostelId?: ID;
  userId: ID;
}

/** Step 2 of the wizard: replaces the next tenure's upcoming assignments. */
export function planHandover(s: DemoState, nextTenureId: ID, picks: HolderPick[]) {
  const t = s.tenures.find((x) => x.id === nextTenureId);
  if (!t) return;
  s.roleAssignments = s.roleAssignments.filter((r) => !(r.tenureId === nextTenureId && r.status === "upcoming"));
  for (const p of picks) {
    s.roleAssignments.push({ id: `ra-new-${s.seq++}`, ...p, tenureId: nextTenureId, start: t.start, end: t.end, status: "upcoming" });
  }
  emit(s, { action: "handover.assign", resourceType: "tenure", resourceId: nextTenureId, summary: `Named ${picks.length} office-bearers for ${t.label}` }, [
    { userIds: [...new Set(picks.map((p) => p.userId))], kind: "affects_me", title: `You're named for ${t.label}`, body: "Your role starts when the current tenure is closed.", href: "/me" },
  ]);
}

/** Step 3: close the active tenure. Final standings are frozen; assignments flip ended/active. */
export function closeTenure(s: DemoState, tenureId: ID) {
  const t = s.tenures.find((x) => x.id === tenureId);
  const next = s.tenures.filter((x) => x.status === "upcoming").sort((a, b) => a.start.localeCompare(b.start))[0];
  if (!t || t.status !== "active") return;
  const plain = current(s);
  const rows = rankShared(standingsOf({ competitions: plain.competitions.filter((c) => c.tenureId === t.id), results: plain.results }, org(s)).map((r) => ({ hostelId: r.hostelId, total: r.total })));
  const at = emit(
    s,
    { action: "tenure.close", resourceType: "tenure", resourceId: t.id, summary: `Closed tenure ${t.label}${next ? `; ${next.label} is now active` : ""}`, before: "Active", after: "Completed" },
    [{ userIds: s.users.filter((u) => u.role !== "guest").map((u) => u.id), kind: "affects_me", title: `Tenure ${t.label} closed`, body: `Final standings are frozen. ${s.hostels.find((h) => h.id === rows[0]?.hostelId)?.name ?? ""} wins the BRCA Trophy.`, href: "/tenures" }],
  );
  t.status = "completed";
  t.finalTotals = Object.fromEntries(rows.map((r) => [r.hostelId, r.total]));
  t.winnerHostelId = rows[0]?.hostelId;
  t.closedAt = at;
  t.closedBy = s.currentUserId;
  for (const r of s.roleAssignments) {
    if (r.tenureId === t.id && r.status !== "ended") {
      r.status = "ended";
      r.end = at;
    }
    if (next && r.tenureId === next.id && r.status === "upcoming") r.status = "active";
  }
  if (next) next.status = "active";
}

// ───────────────────────── Corrections after Final ─────────────────────────

/** GSec corrects a final result directly: new version, new snapshot in the hash chain, audit. */
export function correctResult(s: DemoState, compId: ID, entries: ResultEntry[], reason: string): boolean {
  const comp = s.competitions.find((c) => c.id === compId);
  const user = me(s);
  if (!comp || comp.status !== "final" || !user || user.role !== "gsec" || reason.trim().length < 10) return false;
  const at = nowIso(s);
  const plain = current(s);
  const sub = { kind: "correction", data: { kind: "correction", compId, entries, reason } } as Submission;
  const out = applySubmission({ competitions: plain.competitions, results: plain.results }, sub, { at, by: user.id });
  const prevVersion = plain.results[compId]?.version ?? 1;
  s.results = out.results;
  s.snapshots.push(nextSnapshot(plain.snapshots, out, org(s), at, `Correction: ${comp.name} (v${prevVersion + 1})`, ACTIVE_TENURE_ID));
  const hostels = new Set([...entries, ...(plain.results[compId]?.entries ?? [])].map((e) => e.hostelId));
  emit(
    s,
    { action: "results.correct", resourceType: "competition", resourceId: compId, summary: `Corrected final results: ${comp.name}`, before: `v${prevVersion}`, after: `v${prevVersion + 1}: ${reason.trim()}` },
    [
      { userIds: s.users.filter((u) => u.role === "hostel_secy" && u.hostelId && hostels.has(u.hostelId)).map((u) => u.id), kind: "affects_me", title: `Results corrected: ${comp.name}`, body: reason.trim(), href: `/competitions/${compId}` },
      { userIds: s.users.filter((u) => u.role === "club_secy" && u.clubId === comp.clubId).map((u) => u.id), kind: "affects_me", title: `GSec corrected ${comp.name}`, body: reason.trim(), href: `/competitions/${compId}` },
    ],
  );
  return true;
}

// ───────────────────────── Audit log ─────────────────────────

/** Seal the open log block now (normally a scheduled job) and open the next one. */
export function sealBlock(s: DemoState) {
  const open = s.logBlocks[s.logBlocks.length - 1];
  if (!open || open.sealedAt) return;
  // The seal is itself an audited action, so it lands in the block being sealed.
  emit(s, { action: "audit.seal", resourceType: "log_block", resourceId: String(open.no), summary: `Sealed log block #${open.no}` });
  const entries = current(s).auditEntries.filter((e) => e.blockNo === open.no);
  open.merkleRoot = merkleOf(entries);
  open.hash = blockHash(open.prevHash, open.merkleRoot, open.no);
  open.sealedAt = nowIso(s);
  s.logBlocks.push({ no: open.no + 1, entryCount: 0, merkleRoot: "", prevHash: open.hash, hash: "" });
}
