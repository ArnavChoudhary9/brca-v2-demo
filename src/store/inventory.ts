// Inventory lifecycle (KT §4 inventory rules). Each function runs inside `set` on the Immer draft.
//
// borrow:     requested → (lender) approved → handed_over (condition noted) → returned (condition + note)
//             or rejected. The item is `on_loan` while handed over; its place is restored on return.
// stock check: in_progress (tick present / missing) → completed; missing items get status `missing`.
// write-off:  a `writeoff` submission; GSec/DGSec approval marks the item `written_off` (see workflow apply()).

import type { Condition, Holder, ID, ItemEvent } from "@/types";
import { CONDITION_LABEL, holderLabel, holderOf, sameHolder } from "@/lib/inventory";
import { inr } from "@/lib/format";
import { emit, type DemoState } from "./index";
import { markSubmitted, newSubmission, usersWithRole } from "./workflow";

const me = (s: DemoState) => s.users.find((u) => u.id === s.currentUserId);
const org = (s: DemoState) => ({ clubs: s.clubs, hostels: s.hostels, users: s.users });

/** Users who manage a holder's items (club secys, hostel secy, or Admins for the store). */
function managers(s: DemoState, h: Holder): ID[] {
  if (h.type === "store") return usersWithRole(s, "admin");
  if (h.type === "club") return s.users.filter((u) => u.role === "club_secy" && u.clubId === h.id).map((u) => u.id);
  if (h.type === "hostel") return s.users.filter((u) => u.role === "hostel_secy" && u.hostelId === h.id).map((u) => u.id);
  return h.id ? [h.id] : [];
}

function event(s: DemoState, itemId: ID, at: string, type: ItemEvent["type"], note: string) {
  const item = s.inventory.find((x) => x.id === itemId);
  item?.history.push({ id: `ev-new-${s.seq++}`, at, byUserId: s.currentUserId, type, note });
}

export function requestBorrow(s: DemoState, itemId: ID, purpose: string, dueAt: string): ID | null {
  const item = s.inventory.find((x) => x.id === itemId);
  const user = me(s);
  const borrower = user && holderOf(user);
  if (!item || !user || !borrower || item.status !== "available") return null;
  const id = `br-new-${s.seq++}`;
  const at = emit(
    s,
    { action: "borrow.request", resourceType: "item", resourceId: itemId, summary: `${holderLabel(borrower, org(s))} requested ${item.name}` },
    [{ userIds: managers(s, item.holder), kind: "action", title: `Borrow request: ${item.name}`, body: `${user.name} (${holderLabel(borrower, org(s))}): ${purpose}`, href: item.holder.type === "store" ? "/app/admin/inventory?tab=requests" : "/app/inventory?tab=in" }],
  );
  s.borrowRequests.unshift({ id, itemId, requesterId: user.id, borrower, lender: { ...item.holder }, purpose, status: "requested", requestedAt: at, dueAt });
  return id;
}

export function decideBorrow(s: DemoState, id: ID, approve: boolean, reason?: string) {
  const b = s.borrowRequests.find((x) => x.id === id);
  if (!b || b.status !== "requested") return;
  const item = s.inventory.find((x) => x.id === b.itemId);
  emit(
    s,
    { action: approve ? "borrow.approve" : "borrow.reject", resourceType: "item", resourceId: b.itemId, summary: `${approve ? "Approved" : "Rejected"} borrow of ${item?.name} by ${holderLabel(b.borrower, org(s))}`, after: reason },
    [{ userIds: [b.requesterId], kind: "my_items", title: `${item?.name}: request ${approve ? "approved" : "declined"}`, body: approve ? "Collect it from the holder; condition is noted at handover." : (reason ?? "The holder declined your request."), href: "/app/inventory?tab=out" }],
  );
  b.status = approve ? "approved" : "rejected";
  b.approvedBy = approve ? s.currentUserId : undefined;
  b.rejectReason = approve ? undefined : reason;
}

export function handOver(s: DemoState, id: ID, condition: Condition) {
  const b = s.borrowRequests.find((x) => x.id === id);
  const item = b && s.inventory.find((x) => x.id === b.itemId);
  if (!b || !item || b.status !== "approved") return;
  const who = holderLabel(b.borrower, org(s));
  const at = emit(
    s,
    { action: "borrow.handover", resourceType: "item", resourceId: item.id, summary: `Handed ${item.name} to ${who} (condition: ${CONDITION_LABEL[condition]})`, before: item.place, after: `On loan: ${who}` },
    [{ userIds: [b.requesterId], kind: "my_items", title: `You have ${item.name}`, body: `Condition at handover: ${CONDITION_LABEL[condition]}. Please return it by the due date.`, href: "/app/inventory?tab=out" }],
  );
  b.status = "handed_over";
  b.handedOverAt = at;
  b.handoverCondition = condition;
  b.prevPlace = item.place;
  item.status = "on_loan";
  item.condition = condition;
  item.place = `On loan: ${who}`;
  event(s, item.id, at, "borrowed", `Handed over to ${who} for "${b.purpose}" (condition: ${CONDITION_LABEL[condition]})`);
}

export function returnItem(s: DemoState, id: ID, condition: Condition, note: string) {
  const b = s.borrowRequests.find((x) => x.id === id);
  const item = b && s.inventory.find((x) => x.id === b.itemId);
  if (!b || !item || b.status !== "handed_over") return;
  const who = holderLabel(b.borrower, org(s));
  const worse = b.handoverCondition && b.handoverCondition !== condition;
  const at = emit(
    s,
    { action: "borrow.return", resourceType: "item", resourceId: item.id, summary: `${item.name} returned by ${who} (condition: ${CONDITION_LABEL[condition]})`, before: b.handoverCondition && CONDITION_LABEL[b.handoverCondition], after: CONDITION_LABEL[condition] },
    [{ userIds: [b.requesterId], kind: "my_items", title: `Return recorded: ${item.name}`, body: worse ? `Condition changed: ${CONDITION_LABEL[b.handoverCondition!]} → ${CONDITION_LABEL[condition]}.${note ? ` “${note}”` : ""}` : "Thanks for returning it on record.", href: "/app/inventory?tab=out" }],
  );
  b.status = "returned";
  b.returnedAt = at;
  b.returnCondition = condition;
  b.returnNote = note || undefined;
  item.status = "available";
  item.condition = condition;
  item.place = b.prevPlace ?? item.place.replace(/^On loan: .*/, "Returned to holder");
  event(s, item.id, at, "returned", `Returned by ${who} (condition: ${CONDITION_LABEL[condition]})${note ? `: ${note}` : ""}`);
}

export function moveItem(s: DemoState, itemId: ID, holder: Holder, place: string, note: string) {
  const item = s.inventory.find((x) => x.id === itemId);
  if (!item) return;
  const from = `${holderLabel(item.holder, org(s))}, ${item.place}`;
  const to = `${holderLabel(holder, org(s))}, ${place}`;
  const at = emit(
    s,
    { action: "item.move", resourceType: "item", resourceId: itemId, summary: `Moved ${item.name}`, before: from, after: to },
    sameHolder(item.holder, holder) ? [] : [{ userIds: managers(s, holder), kind: "affects_me", title: `${item.name} transferred to you`, body: `Now held at ${place}.`, href: "/app/inventory" }],
  );
  item.holder = holder;
  item.place = place;
  event(s, itemId, at, "moved", `${from} → ${to}${note ? ` (${note})` : ""}`);
}

export function setCondition(s: DemoState, itemId: ID, condition: Condition, note: string) {
  const item = s.inventory.find((x) => x.id === itemId);
  if (!item || item.condition === condition) return;
  const at = emit(s, { action: "item.condition", resourceType: "item", resourceId: itemId, summary: `Condition of ${item.name}`, before: CONDITION_LABEL[item.condition], after: CONDITION_LABEL[condition] });
  event(s, itemId, at, "condition", `${CONDITION_LABEL[item.condition]} → ${CONDITION_LABEL[condition]}${note ? `: ${note}` : ""}`);
  item.condition = condition;
}

// ───────────────────────── Stock check ─────────────────────────

export function startStockCheck(s: DemoState, label: string): ID {
  const open = s.stockChecks.find((c) => c.status === "in_progress");
  if (open) return open.id;
  const id = `sc-new-${s.seq++}`;
  const at = emit(s, { action: "stockcheck.start", resourceType: "stock_check", resourceId: id, summary: `Started stock check: ${label}` });
  s.stockChecks.push({ id, label, startedAt: at, startedBy: s.currentUserId, status: "in_progress", marks: {} });
  return id;
}

export function markStock(s: DemoState, checkId: ID, itemId: ID, mark: "present" | "missing" | "mismatch" | null) {
  const c = s.stockChecks.find((x) => x.id === checkId);
  if (!c || c.status !== "in_progress") return;
  if (mark) c.marks[itemId] = mark;
  else delete c.marks[itemId];
}

export function completeStockCheck(s: DemoState, checkId: ID) {
  const c = s.stockChecks.find((x) => x.id === checkId);
  if (!c || c.status !== "in_progress") return;
  const missing = Object.entries(c.marks).filter(([, m]) => m === "missing").map(([id]) => id);
  const mismatched = Object.entries(c.marks).filter(([, m]) => m === "mismatch").map(([id]) => id);
  const at = emit(
    s,
    { action: "stockcheck.complete", resourceType: "stock_check", resourceId: checkId, summary: `Completed stock check ${c.label}: ${Object.keys(c.marks).length} checked, ${missing.length} missing, ${mismatched.length} mismatched` },
    missing.length ? [{ userIds: usersWithRole(s, "gsec", "dgsec"), kind: "affects_me", title: `Stock check: ${missing.length} item${missing.length > 1 ? "s" : ""} missing`, body: `${c.label} found missing items. Write-off requests may follow.`, href: "/app/approvals" }] : [],
  );
  c.status = "completed";
  for (const [itemId, m] of Object.entries(c.marks)) {
    const item = s.inventory.find((x) => x.id === itemId);
    if (!item) continue;
    if (m === "missing") item.status = "missing";
    event(s, itemId, at, "stock_check", `${c.label} stock check: ${m === "present" ? "present" : m === "missing" ? "MISSING" : "found, but holder/place doesn't match the register"}`);
  }
}

// ───────────────────────── Write-off ─────────────────────────

export function requestWriteoff(s: DemoState, itemId: ID, reason: string): ID | null {
  const item = s.inventory.find((x) => x.id === itemId);
  if (!item || item.status === "written_off") return null;
  const open = s.submissions.find((x) => x.data.kind === "writeoff" && x.data.itemId === itemId && x.status === "pending");
  if (open) return open.id;
  const clubId = item.holder.type === "club" ? item.holder.id : undefined;
  const sub = newSubmission(s, "writeoff", `Write-off: ${item.name}`, clubId as ID, { kind: "writeoff", itemId, reason }, false);
  if (!clubId) delete sub.clubId;
  sub.diff = [
    { field: "Item", before: "", after: `${item.name} (${item.tagId})` },
    { field: "Holder", before: "", after: `${holderLabel(item.holder, org(s))}, ${item.place}` },
    { field: "Book value", before: "", after: inr(item.value) },
    { field: "Status", before: item.status === "missing" ? "Missing" : item.status === "on_loan" ? "On loan" : "Available", after: "Written off" },
    { field: "Reason", before: "", after: reason },
  ];
  markSubmitted(s, sub, "submit");
  return sub.id;
}
