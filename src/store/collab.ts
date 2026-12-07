// Phase 6 actions: notification preferences, notes, issue rooms.
// Each function runs inside `set` on the Immer draft and goes through `emit()`.
//
// | Action          | Who                              | Effect                                                    |
// |-----------------|----------------------------------|-----------------------------------------------------------|
// | setPref         | anyone signed in                 | per-kind channel toggle; Action/Security stay on          |
// | saveNote        | notes.use                        | create/update; newly reached people get "affects_me"      |
// | togglePin       | author or anyone who sees it     | pinned flag (shared, for the demo)                        |
// | deleteNote      | author                           | removes the note                                          |
// | openRoom        | rooms.use                        | room + system message; members get a "rooms" notification |
// | joinRoom        | GSec / DGSec / FIC (non-members) | adds self, system message                                 |
// | addRoomMembers  | room members                     | adds people, system message, notifies them                |
// | postRoomMessage | room members, open rooms only    | message; other members notified                           |
// | closeRoom       | leadership member or the opener  | status closed + resolution; room becomes read-only        |

import type { Channel, ID, Note, NotificationKind, Room } from "@/types";
import { demoNow } from "@/lib/clock";
import { LOCKED_KINDS, canCloseRoom, noteAudience, roomAccess } from "@/lib/collab";
import { can } from "@/lib/can";
import { emit, type DemoState } from "./index";

const me = (s: DemoState) => s.users.find((u) => u.id === s.currentUserId);
const nameOf = (s: DemoState, id: ID) => s.users.find((u) => u.id === id)?.name ?? id;
const nowIso = (s: DemoState) => new Date(demoNow(s.tick)).toISOString();
const list = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// ───────────────────────── Preferences ─────────────────────────

export function setPref(s: DemoState, kind: NotificationKind, channel: Channel, on: boolean) {
  if (LOCKED_KINDS.includes(kind)) return;
  const prefs = s.prefs[s.currentUserId];
  if (!prefs) return;
  prefs[kind][channel] = on;
}

// ───────────────────────── Notes ─────────────────────────

export type NoteInput = Pick<Note, "title" | "body" | "tags" | "pinned" | "share">;

export function saveNote(s: DemoState, input: NoteInput, id?: ID): ID {
  const user = me(s);
  if (!user || !can(user, "notes.use")) return "";
  const existing = id ? s.notes.find((n) => n.id === id) : undefined;
  if (existing && existing.authorId !== user.id) return "";

  const before = existing ? noteAudience(existing, s.users) : [];
  const note: Note = existing ?? {
    id: `note-new-${s.seq++}`,
    authorId: user.id,
    createdAt: nowIso(s),
    updatedAt: nowIso(s),
    ...input,
  };
  Object.assign(note, input);
  const reached = noteAudience(note, s.users).filter((u) => !before.includes(u));

  const at = emit(
    s,
    {
      action: existing ? "note.update" : "note.create",
      resourceType: "note",
      resourceId: note.id,
      summary: `${existing ? "Updated" : "Wrote"} note "${note.title}"${reached.length ? `, shared with ${reached.length} ${reached.length === 1 ? "person" : "people"}` : ""}`,
    },
    reached.length
      ? [{ userIds: reached, kind: "affects_me", title: `Note shared with you: ${note.title}`, body: `${user.name} shared a note with you.`, href: `/app/notes?note=${note.id}` }]
      : [],
  );
  note.updatedAt = at;
  if (!existing) {
    note.createdAt = at;
    s.notes.unshift(note);
  }
  return note.id;
}

export function togglePin(s: DemoState, id: ID) {
  const n = s.notes.find((x) => x.id === id);
  if (n) n.pinned = !n.pinned;
}

export function deleteNote(s: DemoState, id: ID) {
  const n = s.notes.find((x) => x.id === id);
  if (!n || n.authorId !== s.currentUserId) return;
  emit(s, { action: "note.delete", resourceType: "note", resourceId: id, summary: `Deleted note "${n.title}"` });
  s.notes = s.notes.filter((x) => x.id !== id);
}

// ───────────────────────── Rooms ─────────────────────────

function systemMessage(s: DemoState, roomId: ID, text: string, at: string) {
  s.roomMessages.push({ id: `msg-new-${s.seq++}`, roomId, authorId: "system", at, text });
}

export function openRoom(s: DemoState, title: string, memberIds: ID[], firstMessage: string): ID {
  const user = me(s);
  if (!user || !can(user, "rooms.use")) return "";
  const id = `room-new-${s.seq++}`;
  const others = [...new Set(memberIds)].filter((m) => m !== user.id);
  const at = emit(
    s,
    { action: "room.open", resourceType: "room", resourceId: id, summary: `Opened issue room "${title}" with ${others.length} member${others.length === 1 ? "" : "s"}` },
    others.length ? [{ userIds: others, kind: "rooms", title: `Added to room: ${title}`, body: `${user.name} added you.`, href: `/app/rooms/${id}` }] : [],
  );
  const room: Room = { id, title, createdBy: user.id, createdAt: at, memberIds: [user.id, ...others], status: "open" };
  s.rooms.unshift(room);
  systemMessage(s, id, `${user.name} opened the room${others.length ? ` and added ${list(others.map((o) => nameOf(s, o)))}` : ""}.`, at);
  if (firstMessage.trim()) s.roomMessages.push({ id: `msg-new-${s.seq++}`, roomId: id, authorId: user.id, at, text: firstMessage.trim() });
  return id;
}

export function joinRoom(s: DemoState, roomId: ID) {
  const user = me(s);
  const room = s.rooms.find((r) => r.id === roomId);
  if (!user || !room || room.status !== "open" || roomAccess(user, room) !== "can_join") return;
  const at = emit(s, { action: "room.join", resourceType: "room", resourceId: roomId, summary: `Joined issue room "${room.title}"` });
  room.memberIds.push(user.id);
  systemMessage(s, roomId, `${user.name} joined the room.`, at);
}

export function addRoomMembers(s: DemoState, roomId: ID, ids: ID[]) {
  const user = me(s);
  const room = s.rooms.find((r) => r.id === roomId);
  if (!user || !room || room.status !== "open" || !room.memberIds.includes(user.id)) return;
  const fresh = [...new Set(ids)].filter((i) => !room.memberIds.includes(i));
  if (!fresh.length) return;
  const names = list(fresh.map((f) => nameOf(s, f)));
  const at = emit(
    s,
    { action: "room.add_members", resourceType: "room", resourceId: roomId, summary: `Added ${names} to "${room.title}"` },
    [{ userIds: fresh, kind: "rooms", title: `Added to room: ${room.title}`, body: `${user.name} added you.`, href: `/app/rooms/${roomId}` }],
  );
  room.memberIds.push(...fresh);
  systemMessage(s, roomId, `${user.name} added ${names}.`, at);
}

export function postRoomMessage(s: DemoState, roomId: ID, text: string) {
  const user = me(s);
  const room = s.rooms.find((r) => r.id === roomId);
  if (!user || !room || room.status !== "open" || !room.memberIds.includes(user.id) || !text.trim()) return;
  // Messages are end-to-end encrypted: the audit log records that a message was sent, never its text.
  const at = emit(
    s,
    { action: "room.message", resourceType: "room", resourceId: roomId, summary: `Posted an encrypted message in "${room.title}"` },
    [
      {
        userIds: room.memberIds.filter((m) => m !== user.id),
        kind: "rooms",
        title: `New message: ${room.title}`,
        body: `${user.name}: ${text.trim().slice(0, 80)}${text.trim().length > 80 ? "…" : ""}`,
        href: `/app/rooms/${roomId}`,
      },
    ],
  );
  s.roomMessages.push({ id: `msg-new-${s.seq++}`, roomId, authorId: user.id, at, text: text.trim() });
}

export function closeRoom(s: DemoState, roomId: ID, resolution: string) {
  const user = me(s);
  const room = s.rooms.find((r) => r.id === roomId);
  if (!user || !room || !canCloseRoom(user, room) || resolution.trim().length < 5) return;
  const at = emit(
    s,
    { action: "room.close", resourceType: "room", resourceId: roomId, summary: `Closed issue room "${room.title}"`, before: "Open", after: `Closed: ${resolution.trim()}` },
    [
      {
        userIds: room.memberIds.filter((m) => m !== user.id),
        kind: "rooms",
        title: `Room closed: ${room.title}`,
        body: `${user.name}: ${resolution.trim()}`,
        href: `/app/rooms/${roomId}`,
      },
    ],
  );
  room.status = "closed";
  room.resolution = resolution.trim();
  room.closedBy = user.id;
  room.closedAt = at;
  systemMessage(s, roomId, `${user.name} closed the room: ${resolution.trim()}`, at);
}
