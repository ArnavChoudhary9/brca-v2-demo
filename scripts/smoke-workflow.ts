// Workflow smoke: drives the real store actions through flows 4–7 and checks the invariants.
// Run: npm run smoke (runs after the fixture checks).
import "./memory-storage";
import assert from "node:assert/strict";
import { useDemo } from "@/store";
import { CLUB_TOTAL, clubStandings } from "@/lib/scoring";
import { can } from "@/lib/can";
import { ageOf, approvalBlocker, makeRoom, maxNewWeight, overridable, previewImpact, scaleTo, verifySnapshotChain } from "@/lib/workflow";
import { DEMO_NOW_MS } from "@/lib/clock";
import { ist } from "@/lib/clock";
import { pts } from "@/lib/format";

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };
const st = () => useDemo.getState();
const as = (id: string) => st().setCurrentUser(id);
const sub = (id: string) => st().submissions.find((x) => x.id === id)!;
const comp = (id: string) => st().competitions.find((x) => x.id === id)!;
const sums = () => st().clubs.map((c) => st().competitions.filter((x) => x.clubId === c.id && x.status !== "draft").reduce((s, x) => s + x.weight100, 0));
const org = () => ({ clubIds: st().clubs.map((c) => c.id), hostelIds: st().hostels.map((h) => h.id), share: st().config.shareTable });

// Pure helpers
ok(Object.values(scaleTo({ a: 1, b: 1, c: 1 }, 10000)).reduce((s, v) => s + v, 0) === 10000, "scaleTo sums exactly");
ok(maxNewWeight(st().competitions, "music") === 10000 - 2500 - 2000, "music: held comps (Solo Vocals final, Instrumental live) are locked");
const room = makeRoom(st().competitions, "music", "x", 1000);
ok(Object.values(room).reduce((s, v) => s + v, 0) === CLUB_TOTAL && room["c-solo-vocals"] === 2500, "makeRoom keeps held comps and 100");

// Ageing (flow 18): Rangoli ~71 h → reminded, PFC ~100 h → escalated
const cfg = st().config.escalation;
ok(ageOf(sub("sub-rangoli-results"), DEMO_NOW_MS, cfg)?.level === "reminded", "Rangoli: 48 h reminder");
ok(ageOf(sub("sub-pfc-allocation"), DEMO_NOW_MS, cfg)?.level === "escalated", "PFC: 96 h escalation");

// Permissions
ok(can("gsec", "submission.decide") && can("dgsec", "submission.decide"), "GSec/DGSec decide");
ok(!can("fic", "submission.decide") && !can("finance", "submission.decide") && !can("club_secy", "submission.decide"), "FIC/Finance/secy can't decide");

// Preview == outcome (Rangoli)
const prev = previewImpact({ competitions: st().competitions, results: st().results }, sub("sub-rangoli-results"), org());
const snaps0 = st().snapshots.length;
const audit0 = st().auditEntries.length;
as("u-gsec");
st().decide("sub-rangoli-results", "approve");
ok(sub("sub-rangoli-results").status === "approved" && comp("c-rangoli").status === "final", "Rangoli approved → final");
const fa = clubStandings("finearts", org().hostelIds, st().competitions, st().results, org().share);
ok(st().results["c-rangoli"].entries.find((e) => e.position === 1)?.hostelId === "nilgiri", "Nilgiri first in Rangoli");
ok(st().snapshots.length === snaps0 + 1, "results approval adds a snapshot");
ok(JSON.stringify(Object.fromEntries(prev.after.map((r) => [r.hostelId, r.total]))) === JSON.stringify(st().snapshots.at(-1)!.totals), "preview matches the approved outcome");
ok(st().auditEntries.length > audit0, "approval audited");
ok(st().notifications.some((n) => n.userId === "u-hostel-girnar" && n.title.includes("Rangoli")), "Girnar secy notified");
void fa;

// Flow 5: Instrumental results → GSec approves
as("u-music");
const entries = ["kumaon", "girnar", "satpura", "nilgiri"].map((h, i) => ({ hostelId: h, position: i + 1 }));
const rid = st().submitResults("c-instrumental", [...entries, { hostelId: "aravali", position: 0 }])!;
ok(comp("c-instrumental").status === "results_pending", "submitted results → results_pending");
st().withdrawSubmission(rid);
ok(comp("c-instrumental").status === "live", "withdraw restores live");
st().resubmit(rid);
ok(comp("c-instrumental").status === "results_pending" && sub(rid).status === "pending", "resubmit");
as("u-dgsec");
st().decide(rid, "return", "Please add Kailash's participation.");
ok(sub(rid).status === "returned" && comp("c-instrumental").status === "live", "return restores live");
as("u-music");
const rid2 = st().submitResults("c-instrumental", [...entries, { hostelId: "aravali", position: 0 }, { hostelId: "kailash", position: 0 }])!;
as("u-gsec");
st().decide(rid2, "approve");
ok(comp("c-instrumental").status === "final" && st().results["c-instrumental"].entries.length === 6, "Instrumental final");
ok(st().notifications.some((n) => n.userId === "u-hostel-kumaon" && n.title.includes("Instrumental")), "Kumaon secy notified");

// Flow 4: new comp → GSec approves → scheduled, music still 100
as("u-music");
const input = { name: "Unplugged Night", description: "Acoustic sets.", rules: "### Rules\n1. Acoustic only.", eligibility: "One entry per hostel.", venue: "SAC Lawns", startsAt: ist("2027-02-02", "18:00"), endsAt: ist("2027-02-02", "21:00"), scoringMethod: "positions" as const, weight100: 1000, onlineEntry: false };
const cid = st().saveCompetition("music", input, true);
const newComp = st().competitions.find((c) => c.name === "Unplugged Night")!;
ok(newComp.status === "draft" && sub(cid).status === "pending", "new comp hidden as draft while pending");
as("u-gsec");
st().decide(cid, "approve");
ok(comp(newComp.id).status === "scheduled" && comp(newComp.id).weight100 === 1000, "approved comp scheduled at 10 pts");
ok(comp("c-solo-vocals").weight100 === 2500, "final comp weight untouched");

// Flow 7: DGSec rejected duet edit → GSec overrides
ok(overridable(sub("sub-duet-edit")), "duet edit overridable");
st().override("sub-duet-edit", "Department talk moved; the auditorium is free.");
ok(sub("sub-duet-edit").overriddenByGsec && comp("c-duet").venue === "LHC Auditorium" && comp("c-duet").version === 2, "override applies the edit");
ok(st().notifications.some((n) => n.userId === "u-dgsec" && n.title.includes("overrode")), "DGSec notified of override");
as("u-dgsec");
const before = sub("sub-pfc-allocation").status;
st().override("sub-pfc-allocation", "nope");
ok(sub("sub-pfc-allocation").status === before, "DGSec cannot override");

// Guard: a new comp can't be approved while a cancelled comp's points are unallocated
as("u-dramatics");
const dId = st().saveCompetition("dramatics", { ...input, name: "Improv Jam", weight100: 1000 }, true);
as("u-gsec");
st().decide(dId, "approve");
ok(sub(dId).status === "pending" && st().competitions.find((c) => c.name === "Improv Jam")!.status === "draft", "Dramatics new comp blocked until Mime is reallocated");
st().decide(dId, "return", "Wait until the Mime split is approved.");

// Guard: a stale allocation can't push PFC past 100
as("u-pfc");
const pId = st().saveCompetition("pfc", { ...input, name: "Reel Making", weight100: 1000 }, true);
as("u-gsec");
st().decide(pId, "approve");
ok(approvalBlocker(sub("sub-pfc-allocation"), st().competitions) !== null, "old PFC allocation is now stale");
st().decide("sub-pfc-allocation", "approve");
ok(sub("sub-pfc-allocation").status === "pending", "stale PFC allocation not approved");
ok(st().competitions.filter((c) => c.clubId === "pfc" && c.status !== "draft").reduce((t, c) => t + c.weight100, 0) === CLUB_TOTAL, "PFC still 100");
st().decide("sub-pfc-allocation", "return", "Redo the split now that Reel Making exists.");

// Flow 6: Mime reallocation draft → submit → approve (Option A)
as("u-dramatics");
const m = sub("sub-mime-reallocation");
st().saveAllocation("dramatics", (m.data as { weights: Record<string, number> }).weights, true, m.id);
as("u-gsec");
const kumBefore = clubStandings("dramatics", org().hostelIds, st().competitions, st().results, org().share).find((r) => r.hostelId === "kumaon")!.total;
st().decide(m.id, "approve");
ok(comp("c-stage-play").weight100 === 4706 && comp("c-nukkad").weight100 === 3529 && comp("c-monoact").weight100 === 1765 && comp("c-mime").weight100 === 0, "Mime split applied");
ok(!!comp("c-mime").reallocatedAt, "reallocatedAt set");
const kumAfter = clubStandings("dramatics", org().hostelIds, st().competitions, st().results, org().share).find((r) => r.hostelId === "kumaon")!.total;
ok(kumBefore === 3000 && kumAfter === 3529, `Kumaon Dramatics ${pts(kumBefore)} → ${pts(kumAfter)}`);

// Cancel another comp: proposed split keeps 100
as("u-quizzing");
st().cancelCompetition("c-mela-quiz", "Quizmaster unavailable this semester.", { "c-general-quiz": 5714, "c-sbt-quiz": 4286 }, true);
ok(comp("c-mela-quiz").status === "cancelled" && !!comp("c-mela-quiz").reallocationDueAt, "cancel takes effect now");

// Invariants
ok(sums().every((x) => x === CLUB_TOTAL), `every club sums to 100 (${sums().join(",")})`);
ok(verifySnapshotChain(st().snapshots), "snapshot chain verifies");
ok(st().snapshots.length === snaps0 + 3, `snapshots: +3 (Rangoli, Instrumental, Mime) → ${st().snapshots.length}`);

console.log(`✓ ${checks} workflow checks passed`);
