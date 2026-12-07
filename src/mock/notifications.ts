import type { Notification, NotificationKind, NotificationPrefs, User } from "@/types";
import { DEMO_NOW_MS, HOUR } from "@/lib/clock";
import { seededRandom } from "@/lib/hash";
import { users } from "./users";
import { rooms } from "./collab";

type T = [kind: NotificationKind, title: string, body: string, href?: string];

const COMMON: T[] = [
  ["affects_me", "Instrumental Solo is live now", "Dogra Hall, 5–9 PM. Results after approval.", "/competitions/c-instrumental"],
  ["affects_me", "Mime cancelled", "Its 15 points will be reallocated across Dramatics events.", "/competitions/c-mime"],
  ["affects_me", "Battle of Bands registrations open", "One band per hostel, up to 8 members.", "/announcements/ann-3"],
  ["affects_me", "Standings updated: Creative Writing final", "New snapshot published with hash 3f9c…", "/standings"],
  ["affects_me", "Winter paid classes are open", "Guitar, western dance, photography and sketching.", "/classes"],
  ["affects_me", "Street Dance Face-off on Thursday", "SAC Lawns, 10 Dec, 7 PM.", "/competitions/c-street-dance"],
  ["affects_me", "Poetry Slam on Wednesday", "SAC Amphitheatre, 9 Dec, 6 PM.", "/competitions/c-poetry-slam"],
  ["security", "New sign-in from Chrome on Android", "If this wasn't you, sign out of other sessions from your profile.", "/me"],
  ["affects_me", "General Quiz this Saturday", "LHC Auditorium, 12 Dec, 3 PM. Online entry open.", "/competitions/c-general-quiz"],
  ["affects_me", "BRCA Trophy: first-semester standings", "Kumaon leads, with Satpura a close second.", "/announcements/ann-5"],
  ["security", "Sign-in with Kerberos", "Signed in from IITD network.", "/me"],
];

const LEADERSHIP: T[] = [
  ["action", "Results awaiting approval: Rangoli", "Submitted by Tanvi Deshpande (Fine Arts).", "/app/approvals"],
  ["action", "Reminder (48 h): Rangoli results still pending", "Approvers were reminded automatically.", "/app/approvals"],
  ["action", "Escalated (96 h): PFC allocation change", "No decision in 96 hours, escalated to GSec.", "/app/approvals"],
  ["action", "Bill BRCA/26-27/0005 needs approval", "Props & set: Stage Play, ₹8,200 (Dramatics).", "/app/approvals"],
  ["action", "Bill BRCA/26-27/0008 needs approval", "Rangoli colours, ₹2,100 reimbursement (Fine Arts).", "/app/approvals"],
  ["action", "Mime reallocation: default applies 10 Dec", "The system split is ready; the secretary can still edit it.", "/app/approvals"],
  ["affects_me", "DGSec rejected: Duet Dance edit", "Priya Nair rejected the date & venue change. You can override.", "/app/approvals"],
  ["rooms", "New message: Venue clash", "Priya Nair: Siddharth, please confirm and I'll close this…", "/app/rooms/room-1"],
  ["rooms", "Judging complaint room is still open", "Opened by Ananya Iyer on 11 Oct.", "/app/rooms/room-3"],
];

const FIC: T[] = [
  ["action", "Bill BRCA/26-27/0004 awaits FIC approval", "Choreographer fee, ₹30,000 (Dance). GSec and Finance have approved.", "/app/approvals"],
  ["affects_me", "Monthly spend summary: November", "₹1,42,350 released across 8 clubs.", "/app/oversight"],
  ["affects_me", "Audit log block #8 anchored", "Anchored to Bitcoin via OpenTimestamps.", "/integrity"],
  ["affects_me", "PFC allocation change escalated", "No decision in 96 hours.", "/app/approvals"],
];

const FINANCE: T[] = [
  ["action", "Bill BRCA/26-27/0003 ready for release", "Costume tailoring, ₹14,500 to Shree Tailors.", "/app/finance/bills"],
  ["action", "Bill BRCA/26-27/0013 ready for release", "Reimbursement to Devansh Kulkarni, ₹5,000.", "/app/finance/bills"],
  ["action", "Release of BRCA/26-27/0012 needs a second person", "Initiated by Neha Gupta; a different Finance user must confirm.", "/app/finance/release/bill-12"],
  ["affects_me", "BRCA/26-27/0004 waiting for FIC", "Finance check done; over ₹25,000.", "/app/bills/bill-04"],
  ["my_items", "Class payment captured: Sketching", "₹1,200 from Sahil Arora (card).", "/app/finance/collections"],
  ["my_items", "Refund processed: Guitar Basics", "₹2,500 refunded to Nandini Shah.", "/app/finance/collections"],
];

const ADMIN: T[] = [
  ["action", "Borrow request: JBL EON712 for Kumaon", "Kumaon hostel day on 19 Dec.", "/app/admin/inventory"],
  ["action", "Winter stock check due", "Planned start 8 Dec.", "/app/admin/inventory"],
  ["my_items", "Item needs repair: Harmonium", "Marked 'Needs repair' at last check.", "/app/admin/inventory"],
  ["affects_me", "Role assignments end 30 Jun 2027", "Plan the handover for 2027–28.", "/app/admin/users"],
  ["rooms", "New message: Venue clash", "Sunita Sharma: LHC 108 is free from 6 PM…", "/app/rooms/room-1"],
];

const SECY_GENERIC: T[] = [
  ["affects_me", "Note shared with you: BRCA core meeting", "Aditya Rao shared a note with all club secretaries.", "/app/notes"],
  ["action", "Submit results within 24 h", "New rule from the 2 Dec core meeting.", "/app/notes"],
  ["my_items", "Budget update", "Your club's committed and spent amounts changed.", "/app/budget"],
];

const CLUB: Record<string, T[]> = {
  music: [
    ["my_items", "Dhol overdue from Kumaon", "Due 2 Dec. Room opened with Kabir Singh.", "/app/inventory"],
    ["my_items", "Bill BRCA/26-27/0001 released", "₹22,000 to Delhi Sound & Light Co.", "/app/bills/bill-01"],
    ["action", "Enter results: Instrumental Solo", "The event is live; results are due within 24 h.", "/app/competitions"],
  ],
  dance: [
    ["action", "DGSec rejected your edit: Duet Dance", "LHC Auditorium is booked on 30 Jan. See the reason.", "/app/submissions"],
    ["my_items", "Bill BRCA/26-27/0004 awaits FIC", "GSec and Finance have approved.", "/app/bills/bill-04"],
    ["rooms", "New message: Venue clash", "Priya Nair replied.", "/app/rooms/room-1"],
  ],
  dramatics: [
    ["action", "Mime reallocation: act by 10 Dec", "The system proposed a split. Edit it or the default applies.", "/app/allocation"],
    ["my_items", "Bill BRCA/26-27/0005 submitted", "Waiting for GSec/DGSec.", "/app/bills/bill-05"],
  ],
  finearts: [
    ["affects_me", "Reminder sent for Rangoli results", "Approvers were reminded after 48 h.", "/app/submissions"],
    ["my_items", "Easels with Dramatics until 15 Dec", "Handed over in Good condition.", "/app/inventory"],
  ],
  literary: [
    ["my_items", "Bill BRCA/26-27/0009 rejected", "Pay each judge separately.", "/app/bills/bill-09"],
  ],
  debating: [
    ["action", "Returned for changes: JAM rules", "Explain how the wildcard round is scored.", "/app/submissions"],
    ["action", "Bill BRCA/26-27/0010 returned", "Attach the corrected invoice.", "/app/bills/bill-10"],
  ],
  quizzing: [
    ["rooms", "Added to room: Venue clash", "Sneha Reddy added you.", "/app/rooms/room-1"],
  ],
  pfc: [
    ["affects_me", "Your allocation change was escalated", "Escalated to GSec after 96 h.", "/app/submissions"],
    ["my_items", "Canon R6 with Girnar until 10 Dec", "Handed over in Good condition.", "/app/inventory"],
  ],
};

const HOSTEL: Record<string, T[]> = {
  girnar: [
    ["my_items", "Canon EOS R6 due back 10 Dec", "Borrowed from PFC for the photo exhibition.", "/app/inventory"],
    ["affects_me", "Girnar is 3rd in the BRCA Trophy", "Close behind Kumaon and Satpura after Creative Writing.", "/standings"],
  ],
  kumaon: [
    ["my_items", "Overdue: Punjabi dhol", "Was due 2 Dec. Please return it to the Music Club.", "/app/inventory"],
    ["action", "Borrow request sent: JBL EON712", "Waiting for the BRCA Store.", "/app/inventory"],
    ["affects_me", "Kumaon leads the BRCA Trophy", "After Creative Writing results.", "/standings"],
  ],
};

const MEMBER: T[] = [
  ["affects_me", "Online entry open: General Quiz", "Register your team before 11 Dec.", "/competitions/c-general-quiz"],
];

const GUEST: T[] = [
  ["affects_me", "Welcome to the BRCA portal", "You signed in with Google, so you have guest access.", "/classes"],
  ["security", "Signed in with Google", "New session on Safari, iPhone.", "/me"],
];

function poolFor(u: User): T[] {
  switch (u.role) {
    case "gsec":
    case "dgsec":
      return [...LEADERSHIP, ...COMMON];
    case "fic":
      return [...FIC, ...LEADERSHIP.slice(0, 4), ...COMMON];
    case "finance":
      return [...FINANCE, ...COMMON];
    case "admin":
      return [...ADMIN, ...COMMON];
    case "club_secy":
      return [...(CLUB[u.clubId!] ?? []), ...SECY_GENERIC, ...COMMON];
    case "hostel_secy":
      return [...(HOSTEL[u.hostelId!] ?? []), ...COMMON];
    case "member":
      return [...MEMBER, ...COMMON];
    case "guest":
      return [...GUEST, ...COMMON.filter(([k]) => k !== "security")];
    default:
      return [];
  }
}

export const notifications: Notification[] = users.flatMap((u) => {
  const rnd = seededRandom(`notif-${u.id}`);
  // Room links only go to people who can open that room (members, or leadership who can join).
  const pool = poolFor(u)
    .filter(([, , , href]) => {
      const roomId = href?.match(/^\/app\/rooms\/(room-[\w-]+)/)?.[1];
      if (!roomId) return true;
      const room = rooms.find((r) => r.id === roomId);
      return !!room && (room.memberIds.includes(u.id) || ["gsec", "dgsec", "fic"].includes(u.role));
    })
    .slice(0, 20);
  let t = DEMO_NOW_MS - 20 * 60_000;
  return pool.map(([kind, title, body, href], i) => {
    t -= Math.floor((1 + rnd() * 14) * HOUR);
    return {
      id: `n-${u.id}-${i}`,
      userId: u.id,
      kind,
      title,
      body,
      href,
      at: new Date(t).toISOString(),
      read: i >= 4,
    };
  });
});

export function defaultPrefs(): NotificationPrefs {
  return {
    action: { inbox: true, email: true, push: true },
    my_items: { inbox: true, email: true, push: false },
    affects_me: { inbox: true, email: false, push: false },
    rooms: { inbox: true, email: false, push: true },
    security: { inbox: true, email: true, push: true },
  };
}
