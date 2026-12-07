// Classes, profile, admin and tenures smoke: drives flows 2, 16, 17, 19 and 20 through the real store.
// Run: npm run smoke
import "./memory-storage";
import assert from "node:assert/strict";
import { useDemo } from "@/store";
import { seatsLeft, enrolBlocker } from "@/lib/classes";
import { verifyChain } from "@/lib/integrity";
import { verifySnapshotChain } from "@/lib/workflow";

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };
const st = () => useDemo.getState();
const as = (id: string) => st().setCurrentUser(id);
const user = (id: string) => st().users.find((u) => u.id === id)!;
const cls = (id: string) => st().paidClasses.find((c) => c.id === id)!;

// ── Flow 2: parent pays for a class ──
as("u-public");
ok(enrolBlocker({ id: "u-public", role: "public" } as never, cls("cls-guitar"), st().enrolments) === "signin", "public must sign in");
as("u-guest");
ok(enrolBlocker(user("u-guest"), cls("cls-sketching"), st().enrolments) === "members", "sketching is members-only for guests");
const seats = seatsLeft(st().enrolments, cls("cls-guitar"));
const receipt = st().enrolInClass("cls-guitar", "upi");
ok(receipt, "guest enrols");
ok(st().payments[0].id === receipt && st().payments[0].status === "captured" && st().payments[0].amount === 2500, "payment captured");
ok(st().enrolments.some((e) => e.userId === "u-guest" && e.classId === "cls-guitar"), "enrolment shows for /me");
ok(seatsLeft(st().enrolments, cls("cls-guitar")) === seats - 1, "seat taken");
ok(enrolBlocker(user("u-guest"), cls("cls-guitar"), st().enrolments) === "enrolled", "can't enrol twice");
ok(st().notifications.some((n) => n.userId === "u-fin-a" && n.href === "/app/finance/collections"), "Finance notified");
ok(st().auditEntries.at(-1)?.action === "class.payment_captured", "payment audited");

// Finance refund
as("u-fin-a");
st().refundPayment(receipt!);
ok(st().payments.find((p) => p.id === receipt)?.status === "refunded", "refunded");
ok(!st().enrolments.some((e) => e.paymentId === receipt), "refund frees the seat");

// Admin creates a class
as("u-admin-a");
const newCls = st().saveClass({ title: "Beatboxing 101", instructor: "Vir", instructorBio: "", schedule: "Fri 6 PM", startDate: "2027-01-15T04:30:00.000Z", sessions: 4, fee: 999, seats: 12, venue: "SAC 101", description: "", openToGuests: true });
ok(cls(newCls).fee === 999, "class created");

// ── Flow 20: member links Google and sets up a passkey ──
as("u-member");
ok(!user("u-member").linkedLogins.google, "member starts without Google");
st().linkLogin("google");
ok(user("u-member").linkedLogins.google, "Google linked");
st().addPasskey("Pixel 8");
ok(user("u-member").mfa === "passkey" && user("u-member").passkeys.length === 1, "passkey added");


// ── Flow 19: audit entry → block → verify ──
as("u-admin-a");
ok(verifyChain(st().logBlocks, st().auditEntries).every((r) => r.ok), "fixture chain verifies");
const sealedEntry = st().auditEntries.find((e) => e.blockNo === 1)!;
const tampered = st().auditEntries.map((e) => (e.id === sealedEntry.id ? { ...e, action: "tampered" } : e));
ok(!verifyChain(st().logBlocks, tampered)[0].ok, "editing an entry breaks its block");
const openNo = st().logBlocks.at(-1)!.no;
st().sealBlock();
ok(st().logBlocks.find((b) => b.no === openNo)?.sealedAt && st().logBlocks.at(-1)!.no === openNo + 1, "open block sealed, new one opened");
ok(verifyChain(st().logBlocks, st().auditEntries).every((r) => r.ok), "chain still verifies after sealing");

// Config
const tiers = st().config.billTiers;
st().updateConfig({ ...st().config, billTiers: { tier1Max: 6000, tier2Max: 30000 } });
ok(st().config.billTiers.tier1Max === 6000, "config updated");
ok(st().auditEntries.at(-1)?.before?.includes("5,000") && st().auditEntries.at(-1)?.after?.includes("6,000"), "config change audited with before/after");
st().updateConfig({ ...st().config, billTiers: tiers });

// Assign role (persona untouched)
const ra = st().assignRole({ userId: "u-member", role: "club_secy", clubId: "music", tenureId: "t2627", start: "2026-12-01T00:00:00.000Z", end: "2027-06-30T00:00:00.000Z" });
ok(st().roleAssignments.find((r) => r.id === ra)?.status === "active", "assignment active");
ok(user("u-member").role === "member", "persona role unchanged");
st().endAssignment(ra);
ok(st().roleAssignments.find((r) => r.id === ra)?.status === "ended", "assignment ended");

// ── Flow 17: correction after Final ──
as("u-gsec");
const finalComp = st().competitions.find((c) => c.status === "final" && c.scoringMethod === "normalised")!;
const prev = st().results[finalComp.id];
const snaps = st().snapshots.length;
const entries = prev.entries.map((e, i) => (i === 0 ? { ...e, score100: (e.score100 ?? 0) + 500 } : e));
ok(!st().correctResult(finalComp.id, entries, "too short"), "reason under 10 chars refused");
ok(st().correctResult(finalComp.id, entries, "Judge sheet was mis-added for one hostel"), "correction applied");
ok(st().results[finalComp.id].version === prev.version + 1 && st().results[finalComp.id].correctionReason, "new version with reason");
ok(st().snapshots.length === snaps + 1 && verifySnapshotChain(st().snapshots), "new snapshot hash, chain still valid");
ok(st().auditEntries.at(-1)?.action === "results.correct", "correction audited");
as("u-dgsec");
ok(!st().correctResult(finalComp.id, prev.entries, "DGSec should not be able to do this"), "DGSec can't correct");

// ── Flow 16: set up 2027–28, hand over, close 2026–27 ──
as("u-gsec");
st().setupTenure("t2728");
const t28 = () => st().tenures.find((t) => t.id === "t2728")!;
ok(t28().draftAllocation && t28().draftAllocation!.length > 20, "2027–28 drafted from this year");
const short = st().clubs.filter((c) => t28().draftAllocation!.filter((r) => r.clubId === c.id).reduce((a, r) => a + r.weight100, 0) !== 10000);
ok(short.length === 0, `draft allocation keeps 100 for every club (short: ${short.map((c) => c.id)})`);
ok(!st().competitions.some((c) => c.tenureId === "t2728"), "no 2027–28 competition rows leak in");
const posts = st().roleAssignments.filter((r) => r.tenureId === "t2627" && r.status === "active");
st().planHandover("t2728", posts.map((p) => ({ role: p.role, clubId: p.clubId, hostelId: p.hostelId, userId: p.role === "club_secy" ? "u-member-2" : p.userId })));
ok(st().roleAssignments.filter((r) => r.tenureId === "t2728" && r.status === "upcoming").length === posts.length, "new holders are upcoming");
st().closeTenure("t2627");
const t27 = st().tenures.find((t) => t.id === "t2627")!;
ok(t27.status === "completed" && t27.finalTotals && t27.winnerHostelId, "2026–27 completed with final standings and winner");
ok(t28().status === "active", "2027–28 active");
ok(st().roleAssignments.find((r) => r.userId === "u-music" && r.tenureId === "t2627")?.status === "ended", "old secy role shows ended");
ok(st().roleAssignments.filter((r) => r.tenureId === "t2728").every((r) => r.status === "active"), "new holders active");
ok(user("u-gsec").role === "gsec", "personas still work after handover");

console.log(`smoke-admin: ${checks} checks passed`);
