// The single permission check for the prototype (fake but central).
// Used to hide/disable buttons, build the sidebar and guard routes.

import type { ID, Role, User } from "@/types";

export type Action =
  // public / guest / member
  | "csv.download"
  | "class.enrol"
  | "profile.view"
  | "notifications.view"
  | "comp.register"
  // workspace
  | "workspace.view"
  | "comp.manage"
  | "comp.view_workspace"
  | "results.submit"
  | "allocation.edit"
  | "submissions.view"
  | "budget.view"
  | "bill.raise"
  | "bill.view"
  | "inventory.view"
  | "inventory.borrow"
  | "inventory.lend"
  | "inventory.admin"
  | "stockcheck.run"
  | "writeoff.request"
  | "writeoff.approve"
  | "notes.use"
  | "rooms.use"
  | "rooms.close"
  | "hostel.dashboard"
  // leadership
  | "approvals.view"
  | "approval.decide"
  | "submission.decide"
  | "approval.override"
  | "bill.approve.leadership"
  | "bill.approve.fic"
  | "tenures.view"
  | "tenures.manage"
  | "correction.make"
  | "oversight.view"
  // finance
  | "finance.view"
  | "bill.finance_check"
  | "release.initiate"
  | "release.confirm"
  | "budget.adjust"
  | "collections.view"
  // admin
  | "users.manage"
  | "audit.view"
  | "config.edit"
  | "classes.admin";

const GUEST: Action[] = ["csv.download", "class.enrol", "notifications.view"];
const MEMBER: Action[] = [...GUEST, "profile.view", "comp.register"];
const WORKSPACE_BASE: Action[] = [...MEMBER, "workspace.view"];

const LEADERSHIP: Action[] = [
  ...WORKSPACE_BASE,
  "comp.view_workspace",
  "approvals.view",
  "approval.decide",
  "bill.approve.leadership",
  "bill.view",
  "budget.view",
  "writeoff.approve",
  "notes.use",
  "rooms.use",
  "rooms.close",
  "tenures.view",
  "inventory.view",
];

/** Only GSec and DGSec decide secretaries' submissions; FIC oversees bills. */
const DECIDERS: Action[] = ["submission.decide"];

const TABLE: Record<Role, Action[]> = {
  public: [],
  guest: GUEST,
  member: MEMBER,
  hostel_secy: [
    ...WORKSPACE_BASE,
    "hostel.dashboard",
    "inventory.view",
    "inventory.borrow",
    "inventory.lend",
    "notes.use",
    "rooms.use",
  ],
  club_secy: [
    ...WORKSPACE_BASE,
    "comp.manage",
    "comp.view_workspace",
    "results.submit",
    "allocation.edit",
    "submissions.view",
    "budget.view",
    "bill.raise",
    "bill.view",
    "inventory.view",
    "inventory.borrow",
    "inventory.lend",
    "writeoff.request",
    "notes.use",
    "rooms.use",
  ],
  admin: [
    ...WORKSPACE_BASE,
    "users.manage",
    "audit.view",
    "config.edit",
    "classes.admin",
    "inventory.view",
    "inventory.admin",
    "inventory.lend",
    "stockcheck.run",
    "writeoff.request",
    "notes.use",
    "rooms.use",
  ],
  finance: [
    ...WORKSPACE_BASE,
    "finance.view",
    "bill.view",
    "bill.finance_check",
    "release.initiate",
    "release.confirm",
    "budget.adjust",
    "collections.view",
    "approvals.view",
    "notes.use",
    "rooms.use",
  ],
  dgsec: [...LEADERSHIP, ...DECIDERS],
  gsec: [...LEADERSHIP, ...DECIDERS, "approval.override", "tenures.manage", "correction.make"],
  fic: [
    ...LEADERSHIP,
    "bill.approve.fic",
    "oversight.view",
    "audit.view",
    "collections.view",
    "finance.view",
  ],
};

export interface Resource {
  clubId?: ID;
  hostelId?: ID;
  ownerId?: ID;
}

type Subject = Role | Pick<User, "role" | "clubId" | "hostelId" | "id"> | null | undefined;

function roleOf(s: Subject): Role {
  if (!s) return "public";
  return typeof s === "string" ? s : s.role;
}

/** Scoped actions: a secretary may only act on their own club/hostel. */
const CLUB_SCOPED: Action[] = [
  "comp.manage",
  "results.submit",
  "allocation.edit",
  "bill.raise",
];
const HOSTEL_SCOPED: Action[] = ["hostel.dashboard"];

export function can(subject: Subject, action: Action, resource?: Resource): boolean {
  const role = roleOf(subject);
  if (!TABLE[role].includes(action)) return false;
  if (!resource || typeof subject !== "object" || !subject) return true;

  if (role === "club_secy" && resource.clubId && CLUB_SCOPED.includes(action)) {
    return subject.clubId === resource.clubId;
  }
  if (role === "hostel_secy" && resource.hostelId && HOSTEL_SCOPED.includes(action)) {
    return subject.hostelId === resource.hostelId;
  }
  if (resource.ownerId && action === "bill.view" && role === "club_secy") {
    return subject.id === resource.ownerId || subject.clubId === resource.clubId;
  }
  return true;
}

export function allowedActions(role: Role): Action[] {
  return TABLE[role];
}

export const ROLE_LABEL: Record<Role, string> = {
  public: "Public",
  guest: "Guest",
  member: "IITD member",
  hostel_secy: "Hostel cultural secretary",
  club_secy: "Club secretary",
  admin: "Admin",
  finance: "Finance",
  dgsec: "DGSec",
  gsec: "GSec",
  fic: "FIC",
};

export const ROLE_SHORT: Record<Role, string> = {
  public: "Public",
  guest: "Guest",
  member: "Member",
  hostel_secy: "Hostel secy",
  club_secy: "Club secy",
  admin: "Admin",
  finance: "Finance",
  dgsec: "DGSec",
  gsec: "GSec",
  fic: "FIC",
};

/** Roles shown the "MFA recommended" banner. */
export const MFA_ROLES: Role[] = ["admin", "finance", "gsec", "dgsec", "fic"];

export const WORKSPACE_ROLES: Role[] = [
  "hostel_secy",
  "club_secy",
  "admin",
  "finance",
  "dgsec",
  "gsec",
  "fic",
];
