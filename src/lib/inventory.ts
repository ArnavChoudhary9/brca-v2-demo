// Inventory helpers (KT §4 inventory rules). Pure: no store imports.

import type { BorrowRequest, Club, Condition, Holder, Hostel, User } from "@/types";

export const CONDITIONS: Condition[] = ["new", "good", "fair", "needs_repair", "unusable"];

export const CONDITION_LABEL: Record<Condition, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  needs_repair: "Needs repair",
  unusable: "Unusable",
};

export const CONDITION_TONE: Record<Condition, "green" | "plum" | "amber" | "red" | "grey"> = {
  new: "green",
  good: "green",
  fair: "amber",
  needs_repair: "red",
  unusable: "grey",
};

export function sameHolder(a: Holder, b: Holder): boolean {
  return a.type === b.type && (a.type === "store" || a.id === b.id);
}

/** The holder a signed-in user acts for: their club, their hostel, or the store (Admin). */
export function holderOf(user: Pick<User, "role" | "clubId" | "hostelId" | "id">): Holder | null {
  if (user.role === "club_secy" && user.clubId) return { type: "club", id: user.clubId };
  if (user.role === "hostel_secy" && user.hostelId) return { type: "hostel", id: user.hostelId };
  if (user.role === "admin") return { type: "store" };
  return null;
}

export function holderLabel(h: Holder, org: { clubs: Club[]; hostels: Hostel[]; users: User[] }): string {
  if (h.type === "store") return "BRCA Store";
  if (h.type === "club") return `${org.clubs.find((c) => c.id === h.id)?.name ?? h.id} Club`;
  if (h.type === "hostel") return org.hostels.find((x) => x.id === h.id)?.name ?? h.id ?? "";
  return org.users.find((u) => u.id === h.id)?.name ?? h.id ?? "";
}

export const isOverdue = (b: BorrowRequest, now: number) => b.status === "handed_over" && Date.parse(b.dueAt) < now;

/** Requests that still need someone to act. */
export const isActiveBorrow = (b: BorrowRequest) => ["requested", "approved", "handed_over"].includes(b.status);
