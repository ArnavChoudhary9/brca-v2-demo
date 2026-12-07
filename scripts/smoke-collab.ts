// Collaboration smoke: drives flows 14 (issue room) and 15 (shared note) through the real store,
// checks notification preferences, and that every link in the fixtures and on /demo opens for its user.
// Run: npm run smoke
import "./memory-storage";
import assert from "node:assert/strict";
import { useDemo } from "@/store";
import { can } from "@/lib/can";
import { canSeeNote, roomAccess } from "@/lib/collab";
import { matchRoute } from "@/lib/routes";
import { DEMO_FLOWS } from "@/lib/demo-flows";
import type { User } from "@/types";

let checks = 0;
const ok = (cond: unknown, msg: string) => {
  assert.ok(cond, msg);
  checks++;
};
const st = () => useDemo.getState();
const as = (id: string) => st().setCurrentUser(id);
const user = (id: string) => st().users.find((u) => u.id === id)!;

/** A link opens for `u`: the route exists, `u` passes its guard, and any id in it exists and is visible. */
function linkProblem(href: string, u: User): string | null {
  const path = href.split("?")[0];
  const route = matchRoute(path);
  if (path === "/login") return null;
  if (!route) return "no route";
  if (route.action && !can(u, route.action)) return `fails ${route.action}`;
  const s = st();
  const comp = path.match(/^\/(?:app\/)?competitions\/([^/]+)/)?.[1];
  if (comp && comp !== "new" && !s.competitions.some((c) => c.id === comp)) return `missing comp ${comp}`;
  const room = path.match(/^\/app\/rooms\/([^/]+)/)?.[1];
  if (room) {
    const r = s.rooms.find((x) => x.id === room);
    if (!r) return `missing room ${room}`;
    if (roomAccess(u, r) === "none") return `not allowed in ${room}`;
  }
  const bill = path.match(/^\/app\/(?:bills|finance\/release)\/([^/]+)/)?.[1];
  if (bill && bill !== "new" && !s.bills.some((b) => b.id === bill)) return `missing bill ${bill}`;
  const ann = path.match(/^\/announcements\/([^/]+)/)?.[1];
  if (ann && !s.announcements.some((a) => a.id === ann)) return `missing announcement ${ann}`;
  const note = href.match(/[?&]note=([^&]+)/)?.[1];
  if (note) {
    const n = s.notes.find((x) => x.id === note);
    if (!n || !canSeeNote(u, n)) return `can't see note ${note}`;
  }
  return null;
}

// ── Fixture notifications all lead somewhere their recipient can open ──
for (const n of st().notifications) {
  if (!n.href) continue;
  const problem = linkProblem(n.href, user(n.userId));
  ok(!problem, `notification ${n.id} → ${n.href}: ${problem}`);
}

// ── /demo flows start somewhere the starting user can open ──
ok(DEMO_FLOWS.length === 20, "20 demo flows");
for (const f of DEMO_FLOWS) {
  const u = f.startUserId === "u-public" ? ({ id: "u-public", role: "public" } as User) : user(f.startUserId);
  ok(u, `flow ${f.no}: user ${f.startUserId} exists`);
  const problem = linkProblem(f.startHref, u);
  ok(!problem, `flow ${f.no} → ${f.startHref}: ${problem}`);
}

// ── Preferences: Action and Security can't be switched off ──
as("u-music");
st().setPref("affects_me", "email", true);
ok(st().prefs["u-music"].affects_me.email, "optional kind toggles on");
st().setPref("action", "email", false);
st().setPref("security", "push", false);
ok(st().prefs["u-music"].action.email && st().prefs["u-music"].security.push, "locked kinds stay on");

// ── Flow 15: GSec note shared with all club secretaries ──
as("u-gsec");
const noteId = st().saveNote({ title: "Core meeting: 9 Dec", body: "## Decisions\n- Results within 24 h", tags: ["meeting"], pinned: false, share: { userIds: [], clubIds: [], roles: ["club_secy"] } });
const note = st().notes.find((n) => n.id === noteId)!;
ok(note && note.authorId === "u-gsec", "note created");
const secys = st().users.filter((u) => u.role === "club_secy");
ok(secys.every((u) => canSeeNote(u, note)), "every club secy sees the note");
ok(!canSeeNote(user("u-fin-a"), note), "Finance doesn't");
ok(secys.every((u) => st().notifications.some((n) => n.userId === u.id && n.href === `/app/notes?note=${noteId}`)), "secys notified with a deep link");
ok(st().auditEntries.at(-1)?.action === "note.create", "note audited");
const before = st().notifications.length;
st().saveNote({ ...note, body: note.body + "\n- Bills on Tuesdays" }, noteId);
ok(st().notifications.length === before, "editing doesn't re-notify the same people");
st().saveNote({ ...note, share: { ...note.share, roles: ["club_secy", "finance"] } }, noteId);
ok(st().notifications.some((n) => n.userId === "u-fin-a" && n.href?.includes(noteId)), "widening the share notifies only the new people");
as("u-music");
st().saveNote({ ...note, title: "hijacked" }, noteId);
ok(st().notes.find((n) => n.id === noteId)!.title !== "hijacked", "only the author edits");
const priv = st().saveNote({ title: "Private draft", body: "x", tags: [], pinned: false, share: { userIds: [], clubIds: [], roles: [] } });
ok(!canSeeNote(user("u-gsec"), st().notes.find((n) => n.id === priv)!), "private by default");

// ── Flow 14: secy opens a room, adds GSec + Admin, messages, GSec closes ──
as("u-dance");
const roomId = st().openRoom("Venue clash for Dance comp", ["u-gsec"], "Duet Dance and Debate finals both have LHC on 30 Jan.");
const room = () => st().rooms.find((r) => r.id === roomId)!;
ok(room().status === "open" && room().memberIds.includes("u-gsec"), "room opened with GSec");
st().addRoomMembers(roomId, ["u-admin-a"]);
ok(room().memberIds.includes("u-admin-a"), "admin added");
ok(st().notifications.some((n) => n.userId === "u-admin-a" && n.href === `/app/rooms/${roomId}`), "admin notified");
ok(roomAccess(user("u-music"), room()) === "none", "non-member can't open it");
ok(roomAccess(user("u-dgsec"), room()) === "can_join", "DGSec can join");
as("u-admin-a");
st().postRoomMessage(roomId, "LHC 108 is free that evening.");
ok(st().roomMessages.at(-1)?.authorId === "u-admin-a", "admin posts");
ok(!st().auditEntries.at(-1)?.summary.includes("LHC 108"), "audit never stores message text");
as("u-gsec");
st().closeRoom(roomId, "Debate finals move to LHC 108; Duet Dance keeps the auditorium.");
ok(room().status === "closed" && room().closedBy === "u-gsec" && room().resolution, "GSec closes with resolution");
ok(st().notifications.some((n) => n.userId === "u-dance" && n.title.startsWith("Room closed")), "opener notified of close");
const msgs = st().roomMessages.length;
as("u-dance");
st().postRoomMessage(roomId, "one more thing");
ok(st().roomMessages.length === msgs, "closed rooms are read-only");

// ── Finance can use rooms (u-fin-a is in a fixture room) ──
ok(can(user("u-fin-a"), "rooms.use"), "Finance can open rooms");

// ── Reset restores fixtures ──
st().resetDemo();
ok(!st().rooms.some((r) => r.id === roomId) && !st().notes.some((n) => n.id === noteId), "reset restores fixtures");

console.log(`smoke-collab: ${checks} checks passed`);
