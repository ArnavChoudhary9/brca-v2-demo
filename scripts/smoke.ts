// Smoke check for fixtures and scoring rules (KT §4, §7). Run: npm run smoke
import assert from "node:assert/strict";
import { createSeed } from "@/mock";
import { CLUB_TOTAL, brcaStandings, clubStandings, proposeReallocation, rankTotals, sumWeights, divRoundHalfUp, compPoints } from "@/lib/scoring";
import { can } from "@/lib/can";
import { inr, pts, fmtDateTime } from "@/lib/format";
import { matchRoute } from "@/lib/routes";

const d = createSeed();
const hostelIds = d.hostels.map((h) => h.id);
const clubIds = d.clubs.map((c) => c.id);
let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };

// Weights sum to 100 per club (cancelled comp still counted until reallocation is approved)
for (const c of d.clubs) {
  const w = d.competitions.filter((x) => x.clubId === c.id).reduce((s, x) => s + x.weight100, 0);
  ok(w === CLUB_TOTAL, `${c.id} weights sum to ${w}, expected ${CLUB_TOTAL}`);
}

// Reallocation keeps 100
const dram = Object.fromEntries(d.competitions.filter((x) => x.clubId === "dramatics").map((x) => [x.id, x.weight100]));
const re = proposeReallocation(dram, "c-mime");
ok(sumWeights(re) === CLUB_TOTAL && !("c-mime" in re), `reallocation sums to ${sumWeights(re)}`);
ok(sumWeights(proposeReallocation({ a: 3000, b: 4000, c: 3000 }, "a")) === CLUB_TOTAL, "30/40/30 reallocation");
ok(sumWeights(proposeReallocation({ a: 3333, b: 3333, c: 3334, x: 0 }, "c")) === CLUB_TOTAL, "odd reallocation");

// Shared ranks
assert.deepEqual(rankTotals([50, 40, 40, 30]), [1, 2, 2, 4]); checks++;
assert.deepEqual(rankTotals([10, 10, 10]), [1, 1, 1]); checks++;

// Rounding
ok(divRoundHalfUp(5, 2) === 3 && divRoundHalfUp(4, 2) === 2 && divRoundHalfUp(1, 3) === 0, "round half up");
const p = compPoints({ scoringMethod: "normalised", weight100: 2500 }, [{ hostelId: "a", score100: 8550 }, { hostelId: "b", score100: 9000 }], d.config.shareTable);
ok(p.b === 2500 && p.a === 2375, `normalised points ${JSON.stringify(p)}`);

// Standings
const brca = brcaStandings(clubIds, hostelIds, d.competitions, d.results, d.config.shareTable);
const ranks = brca.map((r) => r.rank);
ok(new Set(ranks).size < ranks.length, "BRCA standings contain a shared rank");
const tieRows = brca.filter((r) => r.hostelId === "udaigiri" || r.hostelId === "vindhyachal");
ok(tieRows[0].rank === tieRows[1].rank, "Udaigiri & Vindhyachal share a rank");
const finalWeight = d.competitions.filter((c) => c.status === "final").reduce((s, c) => s + c.weight100, 0);
ok(brca.every((r) => r.total <= finalWeight), "each hostel at most the sum of final weights");
const music = clubStandings("music", hostelIds, d.competitions, d.results, d.config.shareTable);
ok(music[0].total === 2500, "music leader has full Solo Vocals points");

// Status mix
const by = (s: string) => d.competitions.filter((c) => c.status === s).length;
ok(by("final") === 6, "6 finals");
ok(by("cancelled") === 1, "1 cancelled");
ok(Object.keys(d.results).length === 6, "6 results");
const weekEnd = Date.parse("2026-12-14T00:00:00+05:30"), now = Date.parse("2026-12-07T00:00:00+05:30");
ok(d.competitions.filter((c) => ["live", "scheduled"].includes(c.status) && Date.parse(c.startsAt) >= now && Date.parse(c.startsAt) < weekEnd).length === 4, "4 live/scheduled this week");

// People per role
const count = (r: string) => d.users.filter((u) => u.role === r).length;
ok(count("finance") === 2 && count("admin") === 2 && count("gsec") === 1 && count("dgsec") === 1 && count("fic") === 1, "leadership/finance/admin counts");
ok(count("club_secy") >= 3 && count("hostel_secy") === 2, "secy counts");
ok(d.users.length >= 24, `~25 users (${d.users.length})`);

// Other fixture sizes
ok(d.inventory.length >= 40, `inventory ${d.inventory.length}`);
ok(d.inventory.some((i) => i.name.startsWith("Yamaha PSR") && i.holder.type === "club" && i.holder.id === "music"), "Yamaha keyboard with Music");
ok(d.borrowRequests.filter((b) => b.status === "handed_over").length === 3, "3 active borrows");
ok(d.bills.length === 15, "15 bills");
ok(d.paidClasses.length === 4, "4 classes");
ok(d.notes.length === 6 && d.rooms.filter((r) => r.status === "open").length === 3 && d.rooms.filter((r) => r.status === "closed").length === 2, "notes/rooms");
ok(d.announcements.length === 5, "5 announcements");
ok(d.auditEntries.length >= 55 && d.logBlocks.filter((b) => b.sealedAt).length === 8, `audit ${d.auditEntries.length} entries, ${d.logBlocks.length} blocks`);
for (let i = 1; i < d.logBlocks.length; i++) ok(d.logBlocks[i].prevHash === d.logBlocks[i - 1].hash, `block ${i + 1} chains`);
for (const u of d.users) {
  const n = d.notifications.filter((x) => x.userId === u.id).length;
  ok(n >= 10, `${u.name} has ${n} notifications`);
}
ok(d.snapshots.length === 6 && d.snapshots[5].hash.length === 64, "6 snapshots");

// Permissions
const secy = d.users.find((u) => u.id === "u-music")!;
ok(can(secy, "comp.manage", { clubId: "music" }) && !can(secy, "comp.manage", { clubId: "dance" }), "club scope");
ok(!can("public", "workspace.view") && can("gsec", "approval.override") && !can("dgsec", "approval.override"), "override rights");
ok(can("finance", "release.confirm") && !can("gsec", "release.confirm"), "release rights");

// Format & routes
ok(inr(125000) === "₹1,25,000", `inr ${inr(125000)}`);
ok(pts(2375) === "23.75" && pts(5) === "0.05", "pts");
ok(fmtDateTime("2026-12-07T12:30:00.000Z").includes("6:00"), `IST ${fmtDateTime("2026-12-07T12:30:00.000Z")}`);
ok(matchRoute("/app/competitions/new")?.label === "New competition", "static route beats dynamic");
ok(matchRoute("/app/bills/bill-03")?.pattern === "/app/bills/[id]", "dynamic route");

console.log(`✓ ${checks} smoke checks passed`);
console.log("Top 5:", brca.slice(0, 5).map((r) => `${r.rank}. ${r.hostelId} ${pts(r.total)}`).join(" | "));
console.log("Ranks:", brca.map((r) => `${r.rank}:${r.hostelId}`).join(" "));
console.log("Mime reallocation:", Object.entries(re).map(([k, v]) => `${k}=${pts(v)}`).join(", "));
