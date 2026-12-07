// Bill lifecycle (KT §4 money rules). Each function runs inside `set` on the Immer draft.
//
// status              meaning                                         who acts next
// draft               saved by the secretary, not sent                 secretary (submit)
// submitted           waiting for the leadership step                  GSec / DGSec
// approved            ≥ 1 step done, more needed (by amount tier)      Finance check, then FIC
// ready_for_release   every required step done                         Finance A initiates → Finance B confirms → UTR
//                     (`release.initiatedBy` set = waiting for the second Finance user)
// released            UTR recorded; counts as "spent"
// rejected / returned any step can reject or send back; returned bills can be edited and resubmitted

import type { Bill, BillApproval, BillItem, ID, ReleaseMode } from "@/types";
import { ACTIVE_TENURE_ID } from "@/mock";
import { inr } from "@/lib/format";
import { nextStep, STEP_LABEL, STEP_ROLES, tierText } from "@/lib/money";
import { emit, type DemoState } from "./index";
import { markSubmitted, newSubmission, usersWithRole } from "./workflow";

export interface BillInput {
  title: string;
  compId?: ID;
  items: BillItem[];
  invoiceName?: string;
  releaseMode: ReleaseMode;
  payee: Bill["payee"];
}

const me = (s: DemoState) => s.users.find((u) => u.id === s.currentUserId);
const billHref = (id: ID) => `/app/bills/${id}`;

function stepUsers(s: DemoState, bill: Bill): ID[] {
  const step = nextStep(bill, s.config);
  return step ? usersWithRole(s, ...STEP_ROLES[step]) : [];
}

/** Create or update a draft/returned bill; optionally submit it. Returns the bill id. */
export function saveBill(s: DemoState, input: BillInput, submit: boolean, billId?: ID): ID {
  const user = me(s);
  let bill = billId ? s.bills.find((b) => b.id === billId) : undefined;
  const amount = input.items.reduce((t, i) => t + i.qty * i.unitPrice, 0);
  if (!bill) {
    const no = Math.max(0, ...s.bills.map((b) => Number(b.number.split("/").pop()))) + 1;
    const id = `bill-new-${s.seq++}`;
    s.bills.unshift({
      id,
      number: `BRCA/26-27/${String(no).padStart(4, "0")}`,
      clubId: user?.clubId ?? "",
      tenureId: ACTIVE_TENURE_ID,
      status: "draft",
      raisedBy: s.currentUserId,
      createdAt: new Date().toISOString(), // replaced below by the demo clock
      approvals: [],
      comments: [],
      amount,
      ...input,
    });
    bill = s.bills[0];
  } else {
    Object.assign(bill, input, { amount });
  }
  const at = emit(
    s,
    {
      action: submit ? "bill.submit" : "bill.save_draft",
      resourceType: "bill",
      resourceId: bill.id,
      summary: `${submit ? "Submitted" : "Saved draft"} ${bill.number}: ${bill.title} (${inr(amount)})`,
    },
    [],
  );
  if (!billId) bill.createdAt = at;
  if (submit) {
    bill.status = "submitted";
    bill.submittedAt = at;
    bill.approvals = []; // a resubmitted bill starts its approvals again
    bill.release = undefined;
    emit(s, null, [
      {
        userIds: stepUsers(s, bill),
        kind: "action",
        title: `Bill to approve: ${bill.title}`,
        body: `${inr(amount)} from ${user?.name ?? "a secretary"}. Route: ${tierText(amount, s.config)}.`,
        href: billHref(bill.id),
      },
    ]);
  }
  return bill.id;
}

/** Decide the bill's current step. Only the roles for that step may act. */
export function decideBill(s: DemoState, id: ID, action: BillApproval["action"], note?: string) {
  const bill = s.bills.find((b) => b.id === id);
  const user = me(s);
  if (!bill || !user || !["submitted", "approved"].includes(bill.status)) return;
  const step = nextStep(bill, s.config);
  if (!step || !STEP_ROLES[step].includes(user.role)) return;
  const verb = action === "approve" ? "approved" : action === "reject" ? "rejected" : "returned for changes";
  const at = emit(
    s,
    {
      action: `bill.${action}`,
      resourceType: "bill",
      resourceId: id,
      summary: `${STEP_LABEL[step]}: ${verb} ${bill.number} (${inr(bill.amount)})`,
      before: bill.status,
      after: note,
    },
    [
      {
        userIds: [bill.raisedBy],
        kind: "my_items",
        title: `${bill.title}: ${verb}`,
        body: note ? `${user.name}: “${note}”` : `${STEP_LABEL[step]} done by ${user.name}.`,
        href: billHref(id),
      },
    ],
  );
  bill.approvals.push({ step, byUserId: user.id, role: user.role, action, at, note });
  if (action === "reject") bill.status = "rejected";
  else if (action === "return") bill.status = "returned";
  else {
    const next = nextStep(bill, s.config);
    bill.status = next ? "approved" : "ready_for_release";
    emit(s, null, [
      next
        ? { userIds: stepUsers(s, bill), kind: "action", title: `${STEP_LABEL[next]} needed: ${bill.title}`, body: `${inr(bill.amount)} · ${bill.number}`, href: billHref(id) }
        : { userIds: usersWithRole(s, "finance"), kind: "action", title: `Ready for release: ${bill.title}`, body: `${inr(bill.amount)} to ${bill.payee.name}`, href: `/app/finance/release/${id}` },
    ]);
  }
}

export function initiateRelease(s: DemoState, id: ID) {
  const bill = s.bills.find((b) => b.id === id);
  if (!bill || bill.status !== "ready_for_release" || bill.release) return;
  const others = usersWithRole(s, "finance").filter((u) => u !== s.currentUserId);
  const at = emit(
    s,
    { action: "release.initiate", resourceType: "bill", resourceId: id, summary: `Initiated release of ${bill.number} (${inr(bill.amount)}) to ${bill.payee.name}` },
    [{ userIds: others, kind: "action", title: `Confirm release: ${bill.title}`, body: `${inr(bill.amount)}. A second Finance officer must confirm.`, href: `/app/finance/release/${id}` }],
  );
  bill.release = { initiatedBy: s.currentUserId, initiatedAt: at };
}

/** Second Finance user confirms. Returns an error message when the two-person rule blocks it. */
export function confirmRelease(s: DemoState, id: ID): string | null {
  const bill = s.bills.find((b) => b.id === id);
  if (!bill?.release || bill.release.confirmedBy) return "Nothing to confirm.";
  if (bill.release.initiatedBy === s.currentUserId) {
    emit(s, {
      action: "release.confirm_blocked",
      resourceType: "bill",
      resourceId: id,
      summary: `Two-person rule: blocked self-confirmation of ${bill.number}`,
    });
    return "You initiated this release, so a different Finance officer must confirm it. This two-person rule stops one person moving money alone.";
  }
  const at = emit(s, { action: "release.confirm", resourceType: "bill", resourceId: id, summary: `Confirmed release of ${bill.number} (${inr(bill.amount)})` });
  bill.release.confirmedBy = s.currentUserId;
  bill.release.confirmedAt = at;
  return null;
}

export function recordUtr(s: DemoState, id: ID, utr: string) {
  const bill = s.bills.find((b) => b.id === id);
  if (!bill?.release?.confirmedBy || bill.status === "released") return;
  const at = emit(
    s,
    { action: "release.utr", resourceType: "bill", resourceId: id, summary: `Released ${bill.number}: ${inr(bill.amount)} to ${bill.payee.name}, UTR ${utr}`, before: "ready_for_release", after: "released" },
    [
      {
        userIds: [bill.raisedBy],
        kind: "my_items",
        title: `Paid: ${bill.title}`,
        body: `${inr(bill.amount)} ${bill.releaseMode === "reimbursement" ? "reimbursed to you" : `released to ${bill.payee.name}`}. UTR ${utr}.`,
        href: billHref(id),
      },
    ],
  );
  bill.release.utr = utr;
  bill.release.releasedAt = at;
  bill.status = "released";
}

export function commentBill(s: DemoState, id: ID, text: string) {
  const bill = s.bills.find((b) => b.id === id);
  if (!bill) return;
  const at = emit(s, { action: "bill.comment", resourceType: "bill", resourceId: id, summary: `Commented on ${bill.number}` });
  bill.comments.push({ byUserId: s.currentUserId, at, text });
}

/** Finance proposes a new club budget; GSec/DGSec approve it in the queue. Returns the submission id. */
export function proposeBudget(s: DemoState, clubId: ID, allocated: number, reason: string): ID {
  const club = s.clubs.find((c) => c.id === clubId);
  const before = s.budgets.find((b) => b.clubId === clubId && b.tenureId === ACTIVE_TENURE_ID)?.allocated ?? 0;
  const sub = newSubmission(s, "budget", `Budget change: ${club?.short ?? clubId}`, clubId, { kind: "budget", clubId, allocated }, false);
  sub.diff = [
    { field: "Allocated (2026–27)", before: inr(before), after: inr(allocated) },
    { field: "Change", before: "", after: `${allocated >= before ? "+" : "−"}${inr(Math.abs(allocated - before))}` },
    { field: "Reason", before: "", after: reason },
  ];
  markSubmitted(s, sub, "submit");
  return sub.id;
}

