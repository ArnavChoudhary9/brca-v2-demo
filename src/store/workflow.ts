// Submission lifecycle (KT §4 approval engine). Each function runs inside `set` on the Immer draft.
//
// kind          submit                          approve                                  reject / return / withdraw
// comp_create   comp exists as `draft` (hidden)  → scheduled, others scaled to keep 100   comp stays draft
// comp_edit     comp untouched                   changes applied, version + 1             nothing changes
// results       comp → results_pending           result written, comp final, snapshot     comp status restored
// allocation    weights untouched                weights applied (+ snapshot if a final   nothing changes
//                                                comp's weight moved)
// reallocation  comp already cancelled           weights applied, cancelled comp → 0,     weights stay; draft can be resubmitted
//                                                snapshot (Option A: finals rescale)

import { current } from "immer";
import type { Competition, CompStatus, Decision, DecisionAction, ID, ResultEntry, Role, Submission, SubmissionData } from "@/types";
import { ACTIVE_TENURE_ID } from "@/mock";
import { demoNow, DAY } from "@/lib/clock";
import {
  applySubmission,
  clone,
  changedFields,
  changesStandings,
  clubWeights,
  compCreateRows,
  compEditRows,
  makeRoom,
  nextSnapshot,
  overridable,
  approvalBlocker,
  resultsDiffRows,
  statusAfterClosing,
  weightRows,
  type Org,
} from "@/lib/workflow";
import { emit, type DemoState, type NotifyInput } from "./index";

const ROLE_NAME: Partial<Record<Role, string>> = { gsec: "GSec", dgsec: "DGSec" };

function org(s: DemoState): Org {
  return { clubIds: s.clubs.map((c) => c.id), hostelIds: s.hostels.map((h) => h.id), share: s.config.shareTable };
}
export const usersWithRole = (s: DemoState, ...roles: Role[]) => s.users.filter((u) => roles.includes(u.role)).map((u) => u.id);
const hostelName = (s: DemoState) => (id: ID) => s.hostels.find((h) => h.id === id)?.name ?? id;
const compName = (s: DemoState) => (id: ID) => s.competitions.find((c) => c.id === id)?.name ?? id;
const me = (s: DemoState) => s.users.find((u) => u.id === s.currentUserId);

function approversNote(s: DemoState, sub: Submission): NotifyInput {
  return {
    userIds: usersWithRole(s, "gsec", "dgsec"),
    kind: "action",
    title: `Approval needed: ${sub.title}`,
    body: `${me(s)?.name ?? "A secretary"} submitted this for approval.`,
    href: `/app/approvals?item=${sub.id}`,
  };
}

export function newSubmission(s: DemoState, kind: Submission["kind"], title: string, clubId: ID, data: SubmissionData, submit: boolean): Submission {
  const at = new Date(demoNow(s.tick)).toISOString();
  const sub: Submission = {
    id: `sub-new-${s.seq++}`,
    kind,
    title,
    clubId,
    submittedBy: s.currentUserId,
    createdAt: at,
    submittedAt: submit ? at : undefined,
    status: submit ? "pending" : "draft",
    data,
    diff: [],
    decisions: [],
  };
  s.submissions.unshift(sub);
  return s.submissions[0];
}

export function markSubmitted(s: DemoState, sub: Submission, verb: string) {
  const at = emit(
    s,
    { action: `submission.${verb}`, resourceType: "submission", resourceId: sub.id, summary: `${verb === "submit" ? "Submitted" : "Saved draft"}: ${sub.title}` },
    verb === "submit" ? [approversNote(s, sub)] : [],
  );
  if (verb === "submit") {
    sub.status = "pending";
    sub.submittedAt = at;
    sub.reminderSentAt = undefined;
    sub.escalatedAt = undefined;
  }
}

// ───────────────────────── Competitions ─────────────────────────

export type CompInput = Pick<
  Competition,
  "name" | "description" | "rules" | "eligibility" | "venue" | "startsAt" | "endsAt" | "scoringMethod" | "weight100" | "onlineEntry"
>;

/** Create or edit a competition. Returns the submission id. */
export function saveCompetition(s: DemoState, clubId: ID, input: CompInput, submit: boolean, compId?: ID): ID {
  const existing = compId ? s.competitions.find((c) => c.id === compId) : undefined;

  // Editing a comp that is already public → comp_edit submission; the comp is untouched until approval.
  if (existing && existing.status !== "draft") {
    const { weight100: _w, ...rest } = input; // weight is changed in Allocation, not here
    void _w;
    const changes = changedFields(existing, rest);
    const sub = newSubmission(s, "comp_edit", `Edit: ${existing.name}`, clubId, { kind: "comp_edit", compId: existing.id, changes }, false);
    sub.diff = compEditRows(existing, changes);
    markSubmitted(s, sub, submit ? "submit" : "draft");
    return sub.id;
  }

  // New comp (or a draft being reworked): the comp lives in `competitions` as a hidden draft.
  let comp = existing;
  if (!comp) {
    const id = `c-new-${s.seq++}`;
    s.competitions.push({
      id,
      tenureId: ACTIVE_TENURE_ID,
      clubId,
      seriesId: id,
      status: "draft",
      version: 1,
      ...input,
    });
    comp = s.competitions[s.competitions.length - 1];
  } else {
    Object.assign(comp, input);
  }
  const plainComps = current(s).competitions;
  const before = clubWeights(plainComps, clubId);
  const after = makeRoom(plainComps, clubId, comp.id, input.weight100);
  const data: SubmissionData = { kind: "comp_create", comp: clone(comp) };
  // Reuse an open draft/returned submission for this comp if there is one.
  let sub = s.submissions.find((x) => x.kind === "comp_create" && x.data.kind === "comp_create" && x.data.comp.id === comp!.id && ["draft", "returned", "withdrawn"].includes(x.status));
  if (sub) sub.data = data;
  else sub = newSubmission(s, "comp_create", `New competition: ${input.name}`, clubId, data, false);
  sub.title = `New competition: ${input.name}`;
  sub.diff = compCreateRows(data.comp, before, after, compName(s));
  markSubmitted(s, sub, submit ? "submit" : "draft");
  return sub.id;
}

// ───────────────────────── Results ─────────────────────────

export function submitResults(s: DemoState, compId: ID, entries: ResultEntry[]): ID | null {
  const comp = s.competitions.find((c) => c.id === compId);
  if (!comp) return null;
  const restore: CompStatus = comp.status === "results_pending" ? statusAfterClosing(comp, demoNow(s.tick)) : comp.status;
  const sub = newSubmission(s, "results", `Results: ${comp.name}`, comp.clubId, { kind: "results", compId, entries }, false);
  sub.diff = resultsDiffRows(entries, s.results[compId]?.entries, hostelName(s));
  sub.restoreStatus = restore;
  comp.status = "results_pending";
  markSubmitted(s, sub, "submit");
  return sub.id;
}

// ───────────────────────── Cancel + allocation ─────────────────────────

export function cancelCompetition(s: DemoState, compId: ID, reason: string, weights: Record<ID, number>, submit: boolean): ID | null {
  const comp = s.competitions.find((c) => c.id === compId);
  if (!comp) return null;
  const before = clubWeights(current(s).competitions, comp.clubId);
  const at = emit(
    s,
    { action: "competition.cancel", resourceType: "competition", resourceId: comp.id, summary: `Cancelled ${comp.name}: ${reason}`, before: comp.status, after: "cancelled" },
    [
      {
        userIds: usersWithRole(s, "gsec", "dgsec"),
        kind: "affects_me",
        title: `${comp.name} cancelled`,
        body: `${weight100Text(comp.weight100)} points will be reallocated across the other events.`,
        href: `/competitions/${comp.id}`,
      },
    ],
  );
  comp.status = "cancelled";
  comp.cancelledAt = at;
  comp.cancelReason = reason;
  comp.reallocationDueAt = new Date(Date.parse(at) + s.config.reallocationDays * DAY).toISOString();
  const sub = newSubmission(s, "reallocation", `Reallocation after cancelling ${comp.name}`, comp.clubId, { kind: "reallocation", clubId: comp.clubId, cancelledCompId: comp.id, weights }, false);
  sub.diff = weightRows(before, { ...weights, [comp.id]: 0 }, compName(s));
  markSubmitted(s, sub, submit ? "submit" : "draft");
  return sub.id;
}

const weight100Text = (w: number) => (w % 100 === 0 ? String(w / 100) : (w / 100).toFixed(2));

/** Allocation change, or an edit + submit of an open reallocation draft. */
export function saveAllocation(s: DemoState, clubId: ID, weights: Record<ID, number>, submit: boolean, subId?: ID): ID {
  const before = clubWeights(current(s).competitions, clubId);
  const open = subId ? s.submissions.find((x) => x.id === subId) : undefined;
  if (open && open.data.kind === "reallocation") {
    open.data.weights = weights;
    open.diff = weightRows(before, { ...weights, [open.data.cancelledCompId]: 0 }, compName(s));
    markSubmitted(s, open, submit ? "submit" : "draft");
    return open.id;
  }
  let sub = open;
  if (sub && sub.data.kind === "allocation") sub.data.weights = weights;
  else sub = newSubmission(s, "allocation", `Allocation change: ${s.clubs.find((c) => c.id === clubId)?.short ?? clubId}`, clubId, { kind: "allocation", clubId, weights }, false);
  sub.diff = weightRows(before, weights, compName(s)).filter((r) => r.before !== r.after);
  markSubmitted(s, sub, submit ? "submit" : "draft");
  return sub.id;
}

// ───────────────────────── Secretary: withdraw / resubmit ─────────────────────────

function restoreComp(s: DemoState, sub: Submission) {
  if (sub.data.kind === "results") {
    const compId = sub.data.compId;
    const comp = s.competitions.find((c) => c.id === compId);
    if (comp && comp.status === "results_pending") comp.status = statusAfterClosing(comp, demoNow(s.tick), sub.restoreStatus);
  }
}

export function withdrawSubmission(s: DemoState, id: ID) {
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub || sub.status !== "pending") return;
  emit(s, { action: "submission.withdraw", resourceType: "submission", resourceId: id, summary: `Withdrew: ${sub.title}` });
  sub.status = "withdrawn";
  restoreComp(s, sub);
}

export function resubmit(s: DemoState, id: ID) {
  const sub = s.submissions.find((x) => x.id === id);
  if (!sub || !["draft", "returned", "withdrawn"].includes(sub.status)) return;
  if (sub.data.kind === "results") {
    const compId = sub.data.compId;
    const comp = s.competitions.find((c) => c.id === compId);
    if (comp && comp.status !== "final") {
      sub.restoreStatus = comp.status === "results_pending" ? sub.restoreStatus : comp.status;
      comp.status = "results_pending";
    }
  }
  markSubmitted(s, sub, "submit");
}

// ───────────────────────── Approver: decide / override ─────────────────────────

function apply(s: DemoState, sub: Submission, at: string) {
  const plain = current(s);
  const d = { competitions: plain.competitions, results: plain.results };
  const snap = changesStandings(sub, d);
  const out = applySubmission(d, sub, { at, by: s.currentUserId });
  s.competitions = out.competitions;
  s.results = out.results;
  if (snap) {
    const reason =
      sub.data.kind === "results"
        ? `Results approved: ${compName(s)(sub.data.compId)}`
        : sub.data.kind === "reallocation"
          ? `Reallocation approved: ${s.clubs.find((c) => c.id === sub.clubId)?.short}`
          : `Approved: ${sub.title}`;
    s.snapshots.push(nextSnapshot(current(s).snapshots, out, org(s), at, reason, ACTIVE_TENURE_ID));
  }
  // Money / inventory submissions change store state that the pure engine doesn't know about.
  if (sub.data.kind === "budget") {
    const { clubId, allocated } = sub.data;
    const b = s.budgets.find((x) => x.clubId === clubId && x.tenureId === ACTIVE_TENURE_ID);
    if (b) b.allocated = allocated;
    else s.budgets.push({ id: `bud-${clubId}-${s.seq++}`, clubId, tenureId: ACTIVE_TENURE_ID, allocated });
  }
  if (sub.data.kind === "writeoff") {
    const item = s.inventory.find((x) => x.id === (sub.data as { itemId: ID }).itemId);
    if (item) {
      item.status = "written_off";
      item.history.push({ id: `ev-new-${s.seq++}`, at, byUserId: s.currentUserId, type: "write_off", note: `Written off: ${sub.data.reason}` });
    }
  }
  // Side-effect notifications
  if (sub.data.kind === "results") {
    const hostels = new Set(sub.data.entries.map((e) => e.hostelId));
    const secys = s.users.filter((u) => u.role === "hostel_secy" && u.hostelId && hostels.has(u.hostelId)).map((u) => u.id);
    const compId = sub.data.compId;
    emit(s, null, [
      {
        userIds: secys,
        kind: "affects_me",
        title: `Results are final: ${compName(s)(compId)}`,
        body: "Standings have been updated with a new snapshot.",
        href: `/competitions/${compId}`,
      },
    ]);
  }
}

/** Where the submitter follows up: Admin/Finance can't open My submissions. */
function submitterHref(s: DemoState, sub: Submission): string {
  if (sub.data.kind === "writeoff") {
    const admin = s.users.find((u) => u.id === sub.submittedBy)?.role === "admin";
    return admin ? `/app/admin/inventory/${sub.data.itemId}` : "/app/inventory";
  }
  if (sub.data.kind === "budget") return "/app/finance/budgets";
  return "/app/submissions";
}

export function decide(s: DemoState, id: ID, action: Exclude<DecisionAction, "override">, reason?: string) {
  const sub = s.submissions.find((x) => x.id === id);
  const user = me(s);
  if (!sub || !user || sub.status !== "pending") return;
  if (action === "approve" && approvalBlocker(sub, current(s).competitions)) return;
  const verb = action === "approve" ? "approved" : action === "reject" ? "rejected" : "returned for changes";
  const at = emit(
    s,
    { action: `submission.${action}`, resourceType: "submission", resourceId: id, summary: `${ROLE_NAME[user.role] ?? user.role} ${verb}: ${sub.title}`, after: reason },
    [
      {
        userIds: [sub.submittedBy],
        kind: "my_items",
        title: `${sub.title}: ${verb}`,
        body: reason ? `${ROLE_NAME[user.role]}: “${reason}”` : `${ROLE_NAME[user.role] ?? "Approver"} ${verb} your submission.`,
        href: submitterHref(s, sub),
      },
    ],
  );
  const decision: Decision = { byUserId: user.id, role: user.role, action, at, reason };
  sub.decisions.push(decision);
  if (action === "approve") {
    sub.status = "approved";
    apply(s, sub, at);
  } else {
    sub.status = action === "reject" ? "rejected" : "returned";
    restoreComp(s, sub);
  }
}

/** GSec overrides a DGSec rejection: the change is applied and DGSec is told. */
export function override(s: DemoState, id: ID, reason: string) {
  const sub = s.submissions.find((x) => x.id === id);
  const user = me(s);
  if (!sub || !user || user.role !== "gsec" || !overridable(sub)) return;
  if (approvalBlocker(sub, current(s).competitions)) return;
  const at = emit(
    s,
    { action: "submission.override", resourceType: "submission", resourceId: id, summary: `GSec overrode DGSec and approved: ${sub.title}`, before: "rejected", after: "approved" },
    [
      { userIds: usersWithRole(s, "dgsec"), kind: "affects_me", title: `GSec overrode your decision: ${sub.title}`, body: `“${reason}”`, href: `/app/approvals?item=${id}` },
      { userIds: [sub.submittedBy], kind: "my_items", title: `${sub.title}: approved by GSec`, body: "GSec overrode the earlier rejection.", href: submitterHref(s, sub) },
    ],
  );
  sub.decisions.push({ byUserId: user.id, role: "gsec", action: "override", at, reason });
  sub.status = "approved";
  sub.overriddenByGsec = true;
  apply(s, sub, at);
}
