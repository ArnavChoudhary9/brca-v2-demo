// Notes, issue rooms and notification preferences (KT §5 /app/notes, /app/rooms, /notifications).
// Pure helpers: no store imports, so pages and smoke scripts share them.

import type { Channel, Note, NotificationKind, Role, Room, User } from "@/types";
import { can } from "./can";

type Who = Pick<User, "id" | "role" | "clubId">;

// ───────────────────────── Notes ─────────────────────────

export const isPrivate = (n: Note) => !n.share.userIds.length && !n.share.clubIds.length && !n.share.roles.length;

/** Private by default; shared with named people, whole clubs (their secretaries) or whole roles. */
export function canSeeNote(user: Who, n: Note): boolean {
  if (n.authorId === user.id) return true;
  if (n.share.userIds.includes(user.id)) return true;
  if (user.clubId && user.role === "club_secy" && n.share.clubIds.includes(user.clubId)) return true;
  return n.share.roles.includes(user.role);
}

/** Everyone a note reaches (excluding its author). Used to notify on share. */
export function noteAudience(n: Note, users: User[]): string[] {
  return users.filter((u) => u.id !== n.authorId && canSeeNote(u, n) && can(u, "notes.use")).map((u) => u.id);
}

// ───────────────────────── Rooms ─────────────────────────

/** Leadership can open any room (and join it); everyone else only sees rooms they're in. */
export const ROOM_OVERSIGHT: Role[] = ["gsec", "dgsec", "fic"];

export function roomAccess(user: Who, room: Room): "member" | "can_join" | "none" {
  if (room.memberIds.includes(user.id)) return "member";
  if (ROOM_OVERSIGHT.includes(user.role)) return "can_join";
  return "none";
}

/** GSec / DGSec / FIC close rooms; so can the person who opened it. */
export function canCloseRoom(user: Who, room: Room): boolean {
  return room.status === "open" && room.memberIds.includes(user.id) && (can(user.role, "rooms.close") || room.createdBy === user.id);
}

// ───────────────────────── Notification preferences ─────────────────────────

export const KIND_LABEL: Record<NotificationKind, string> = {
  action: "Action needed",
  my_items: "My items",
  affects_me: "Affects me",
  rooms: "Rooms",
  security: "Security",
};

export const KIND_HINT: Record<NotificationKind, string> = {
  action: "Approvals, releases and requests waiting for you",
  my_items: "Updates on things you submitted, raised or borrowed",
  affects_me: "Standings, schedule changes and announcements",
  rooms: "Messages in issue rooms you belong to",
  security: "Sign-ins, linked accounts and passkeys",
};

export const CHANNELS: { key: Channel; label: string }[] = [
  { key: "inbox", label: "Inbox" },
  { key: "email", label: "Email" },
  { key: "push", label: "Push" },
];

/** These kinds can't be switched off on any channel. */
export const LOCKED_KINDS: NotificationKind[] = ["action", "security"];
