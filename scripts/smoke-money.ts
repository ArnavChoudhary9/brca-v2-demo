// Money + inventory smoke: drives flows 8–13 through the real store actions.
// Run: npm run smoke
import "./memory-storage";
import assert from "node:assert/strict";
import { useDemo } from "@/store";
import { budgetSummary, nextStep, requiredSteps, waitingOn } from "@/lib/money";
import { isOverdue } from "@/lib/inventory";
import { DEMO_NOW_MS, DAY } from "@/lib/clock";
import type { BillItem } from "@/types";

let checks = 0;
const ok = (cond: unknown, msg: string) => { assert.ok(cond, msg); checks++; };
const st = () => useDemo.getState();
const as = (id: string) => st().setCurrentUser(id);
const bill = (id: string) => st().bills.find((x) => x.id === id)!;
const item = (id: string) => st().inventory.find((x) => x.id === id)!;
const br = (id: string) => st().borrowRequests.find((x) => x.id === id)!;
const cfg = () => st().config;
const one = (desc: string, amount: number): BillItem[] => [{ desc, qty: 1, unitPrice: amount }];

// Tier routing
ok(requiredSteps(3200, cfg()).length === 1, "₹3,200 → tier 1 (GSec/DGSec)");
ok(requiredSteps(18000, cfg()).join() === "leadership,finance_check", "₹18,000 → tier 2");
ok(requiredSteps(40000, cfg()).join() === "leadership,finance_check,fic", "₹40,000 → tier 3");

// Flow 8: ₹18,000 vendor bill → GSec → Finance check → Fin A initiates → Fin B confirms → UTR
as("u-music");
const before = budgetSummary("music", st().budgets, st().bills);
const b8 = st().saveBill({ title: "PA rental: Unplugged", items: one("PA system (1 day)", 18000), releaseMode: "vendor", payee: { name: "Delhi Sound & Light Co.", account: "50200012345678", ifscOrUpi: "HDFC0001234" }, invoiceName: "inv.pdf" }, true);
ok(bill(b8).status === "submitted" && bill(b8).amount === 18000, "bill submitted");
ok(budgetSummary("music", st().budgets, st().bills).committed === before.committed + 18000, "submitted bill is committed");
ok(st().notifications.some((n) => n.userId === "u-gsec" && n.href === `/app/bills/${b8}`), "GSec notified");
as("u-fic");
st().decideBill(b8, "approve");
ok(bill(b8).approvals.length === 0, "FIC can't decide the leadership step");
as("u-gsec");
ok(waitingOn(bill(b8), "gsec", cfg()), "waiting on GSec");
st().decideBill(b8, "approve");
ok(bill(b8).status === "approved" && nextStep(bill(b8), cfg()) === "finance_check", "→ finance check");
as("u-fin-b");
st().decideBill(b8, "approve", "GST invoice OK");
ok(bill(b8).status === "ready_for_release", "→ ready for release");
as("u-fin-a");
st().initiateRelease(b8);
ok(bill(b8).release?.initiatedBy === "u-fin-a", "Fin A initiated");
// Flow 11: Fin A can't confirm own release
const err = st().confirmRelease(b8);
ok(err && !bill(b8).release?.confirmedBy, "two-person rule blocks Fin A");
ok(st().auditEntries.some((a) => a.action === "release.confirm_blocked"), "blocked attempt audited");
as("u-fin-b");
ok(st().confirmRelease(b8) === null && bill(b8).release?.confirmedBy === "u-fin-b", "Fin B confirms");
st().recordUtr(b8, "UTR123456789");
ok(bill(b8).status === "released", "released");
const after = budgetSummary("music", st().budgets, st().bills);
ok(after.spent === before.spent + 18000 && after.committed === before.committed, "spent up, committed back");
ok(st().notifications.some((n) => n.userId === "u-music" && n.title.startsWith("Paid")), "secy notified of payment");

// Flow 9: ₹3,200 reimbursement → DGSec → ready
as("u-music");
const b9 = st().saveBill({ title: "Strings", items: one("Strings", 3200), releaseMode: "reimbursement", payee: { name: "Arjun Malhotra", account: "arjun.m@okhdfc", ifscOrUpi: "UPI" } }, true);
as("u-dgsec");
st().decideBill(b9, "approve");
ok(bill(b9).status === "ready_for_release", "tier 1 ready after DGSec");

// Flow 10: ₹40,000 reaches FIC
as("u-music");
const b10 = st().saveBill({ title: "Stage", items: one("Stage", 40000), releaseMode: "vendor", payee: { name: "X", account: "1234", ifscOrUpi: "HDFC0" } }, true);
as("u-gsec"); st().decideBill(b10, "approve");
as("u-fin-a"); st().decideBill(b10, "approve");
ok(bill(b10).status === "approved" && waitingOn(bill(b10), "fic", cfg()), "waiting on FIC");
as("u-fic"); st().decideBill(b10, "approve");
ok(bill(b10).status === "ready_for_release", "FIC approval → ready");

// Return + resubmit
as("u-music");
const bR = st().saveBill({ title: "Draft", items: one("x", 1000), releaseMode: "vendor", payee: { name: "Y", account: "1", ifscOrUpi: "Z" } }, false);
ok(bill(bR).status === "draft", "draft saved");
st().saveBill({ title: "Draft", items: one("x", 1200), releaseMode: "vendor", payee: { name: "Y", account: "1", ifscOrUpi: "Z" } }, true, bR);
as("u-gsec"); st().decideBill(bR, "return", "Attach the invoice please");
ok(bill(bR).status === "returned", "returned");
as("u-music"); st().saveBill({ title: "Draft", items: one("x", 1200), releaseMode: "vendor", payee: { name: "Y", account: "1", ifscOrUpi: "Z" } }, true, bR);
ok(bill(bR).status === "submitted" && bill(bR).approvals.length === 0, "resubmitted fresh");

// Budget change: Finance proposes, GSec approves
as("u-fin-a");
const bs = st().proposeBudget("literary", 55000, "Lit fest added this year");
as("u-gsec"); st().decide(bs, "approve");
ok(st().budgets.find((b) => b.clubId === "literary")!.allocated === 55000, "budget change applied");

// Flow 12: borrow Yamaha keyboard
ok(isOverdue(br("br-dhol"), DEMO_NOW_MS), "dhol overdue");
as("u-hostel-girnar");
const r = st().requestBorrow("inv-yamaha-kb", "Hostel night", new Date(DEMO_NOW_MS + 5 * DAY).toISOString())!;
ok(br(r).status === "requested" && br(r).lender.id === "music", "requested from Music");
as("u-music");
st().decideBorrow(r, true);
st().handOver(r, "good");
ok(item("inv-yamaha-kb").status === "on_loan" && item("inv-yamaha-kb").place.includes("Girnar"), "on loan to Girnar");
st().returnItem(r, "fair", "Two keys sticky");
ok(item("inv-yamaha-kb").status === "available" && item("inv-yamaha-kb").condition === "fair", "returned Fair");
ok(item("inv-yamaha-kb").place === "SAC Room 204, Shelf B", "place restored");
ok(item("inv-yamaha-kb").history.filter((h) => ["borrowed", "returned"].includes(h.type)).length >= 4, "history updated");

// Flow 13: stock check → missing → write-off → GSec approves
as("u-admin-b");
const sc = st().startStockCheck("Winter 2026");
st().markStock(sc, "inv-tripod", "missing");
st().markStock(sc, "inv-projector", "present");
st().completeStockCheck(sc);
ok(item("inv-tripod").status === "missing", "tripod missing");
const w = st().requestWriteoff("inv-tripod", "Not found in the semester stock check")!;
ok(st().submissions.find((x) => x.id === w)?.status === "pending", "write-off pending");
as("u-gsec"); st().decide(w, "approve");
ok(item("inv-tripod").status === "written_off", "written off");
ok(st().notifications.some((n) => n.userId === "u-admin-b" && n.href === "/app/admin/inventory/inv-tripod"), "admin notified with item link");

console.log(`smoke-money: ${checks} checks passed`);
