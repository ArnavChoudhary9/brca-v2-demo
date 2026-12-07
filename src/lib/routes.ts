// Single registry of every page in the sitemap (KT §5).
// Drives the sidebar, the mobile drawer, route guards and the "coming in phase N" placeholders.

import type { Action } from "./can";

export type NavSection = "explore" | "mine" | "workspace" | "leadership" | "finance" | "admin";

export interface RouteDef {
  pattern: string; // "/competitions/[id]"
  label: string;
  icon: string; // lucide icon name
  section: NavSection;
  /** Required permission; undefined = public. */
  action?: Action;
  /** Shown in sidebar/drawer. */
  nav?: boolean;
  /** Build phase that delivers the page (PLAN.md §6). */
  phase: number;
  description?: string;
}

export const ROUTES: RouteDef[] = [
  // Public
  { pattern: "/", label: "Home", icon: "House", section: "explore", nav: true, phase: 2 },
  { pattern: "/competitions", label: "Competitions", icon: "Trophy", section: "explore", nav: true, phase: 2, description: "All competitions with filters by club, status, date and hostel." },
  { pattern: "/competitions/[id]", label: "Competition", icon: "Trophy", section: "explore", phase: 2, description: "Info, rules, schedule, weight, scoring and results." },
  { pattern: "/standings", label: "Standings", icon: "ChartNoAxesColumn", section: "explore", nav: true, phase: 2, description: "BRCA Trophy with shared ranks, per-club tabs and snapshot hash." },
  { pattern: "/standings/[club]", label: "Club trophy", icon: "ChartNoAxesColumn", section: "explore", phase: 2 },
  { pattern: "/calendar", label: "Calendar", icon: "CalendarDays", section: "explore", nav: true, phase: 2, description: "Month, week and list views coloured by club." },
  { pattern: "/clubs", label: "Clubs", icon: "Users", section: "explore", nav: true, phase: 2 },
  { pattern: "/clubs/[id]", label: "Club", icon: "Users", section: "explore", phase: 2 },
  { pattern: "/hostels", label: "Hostels", icon: "Building2", section: "explore", nav: true, phase: 2 },
  { pattern: "/hostels/[id]", label: "Hostel", icon: "Building2", section: "explore", phase: 2 },
  { pattern: "/announcements", label: "Announcements", icon: "Megaphone", section: "explore", nav: true, phase: 2 },
  { pattern: "/announcements/[id]", label: "Announcement", icon: "Megaphone", section: "explore", phase: 2 },
  { pattern: "/tenures", label: "Tenures", icon: "History", section: "explore", nav: true, phase: 2 },
  { pattern: "/integrity", label: "Audit integrity", icon: "ShieldCheck", section: "explore", nav: true, phase: 8, description: "Log block chain, Merkle roots and the OpenTimestamps anchor." },
  { pattern: "/demo", label: "Demo flows", icon: "PlayCircle", section: "explore", nav: true, phase: 9, description: "The 20 demo flows with Start buttons." },

  // Guest / member
  { pattern: "/classes", label: "Paid classes", icon: "GraduationCap", section: "mine", nav: true, phase: 7, description: "Catalogue of paid classes; guests can enrol and pay." },
  { pattern: "/classes/[id]", label: "Class", icon: "GraduationCap", section: "mine", phase: 7 },
  { pattern: "/classes/success", label: "Receipt", icon: "GraduationCap", section: "mine", phase: 7 },
  { pattern: "/me", label: "My profile", icon: "CircleUser", section: "mine", nav: true, action: "notifications.view", phase: 7, description: "Profile, linked logins, passkeys, enrolments and borrowed items." },
  { pattern: "/notifications", label: "Notifications", icon: "Bell", section: "mine", nav: true, action: "notifications.view", phase: 6, description: "Inbox with tabs and per-kind channel preferences." },
  { pattern: "/notifications/preferences", label: "Notification preferences", icon: "Bell", section: "mine", action: "notifications.view", phase: 6 },

  // Workspace (secretaries)
  { pattern: "/app", label: "Dashboard", icon: "LayoutDashboard", section: "workspace", nav: true, action: "workspace.view", phase: 1 },
  { pattern: "/app/hostel", label: "My hostel", icon: "Building2", section: "workspace", nav: true, action: "hostel.dashboard", phase: 9, description: "Hostel rank, points by club, team entries, items and borrow requests." },
  { pattern: "/app/competitions", label: "My competitions", icon: "Trophy", section: "workspace", nav: true, action: "comp.view_workspace", phase: 3, description: "Your club's competitions; create new ones." },
  { pattern: "/app/competitions/new", label: "New competition", icon: "Trophy", section: "workspace", action: "comp.manage", phase: 3 },
  { pattern: "/app/competitions/[id]/edit", label: "Edit competition", icon: "Trophy", section: "workspace", action: "comp.manage", phase: 3 },
  { pattern: "/app/competitions/[id]/results", label: "Results editor", icon: "Trophy", section: "workspace", action: "results.submit", phase: 3 },
  { pattern: "/app/competitions/[id]/cancel", label: "Cancel competition", icon: "Trophy", section: "workspace", action: "comp.manage", phase: 3 },
  { pattern: "/app/allocation", label: "Allocation", icon: "SlidersHorizontal", section: "workspace", nav: true, action: "allocation.edit", phase: 3, description: "Split your club's 100 trophy points across its competitions." },
  { pattern: "/app/submissions", label: "My submissions", icon: "Send", section: "workspace", nav: true, action: "submissions.view", phase: 3 },
  { pattern: "/app/budget", label: "Budget & bills", icon: "Wallet", section: "workspace", nav: true, action: "bill.raise", phase: 4, description: "Allocated, committed, spent and remaining; your bills." },
  { pattern: "/app/bills/new", label: "Raise a bill", icon: "Receipt", section: "workspace", action: "bill.raise", phase: 4 },
  { pattern: "/app/bills/[id]", label: "Bill", icon: "Receipt", section: "workspace", action: "bill.view", phase: 4 },
  { pattern: "/app/inventory", label: "Inventory", icon: "Package", section: "workspace", nav: true, action: "inventory.borrow", phase: 5, description: "Items you hold and borrow requests in and out." },
  { pattern: "/app/notes", label: "Notes", icon: "NotebookPen", section: "workspace", nav: true, action: "notes.use", phase: 6 },
  { pattern: "/app/rooms", label: "Issue rooms", icon: "MessagesSquare", section: "workspace", nav: true, action: "rooms.use", phase: 6 },
  { pattern: "/app/rooms/[id]", label: "Issue room", icon: "MessagesSquare", section: "workspace", action: "rooms.use", phase: 6 },

  // Leadership
  { pattern: "/app/approvals", label: "Approvals", icon: "CheckCheck", section: "leadership", nav: true, action: "approvals.view", phase: 3, description: "Queue of submissions, allocations, bills and write-offs with diff and impact preview." },
  { pattern: "/app/tenures", label: "Tenures & handover", icon: "History", section: "leadership", nav: true, action: "tenures.view", phase: 8 },
  { pattern: "/app/oversight", label: "Oversight", icon: "Eye", section: "leadership", nav: true, action: "oversight.view", phase: 4, description: "Budget vs spend, bills awaiting FIC, overrides, rooms and integrity." },

  // Finance
  { pattern: "/app/finance/bills", label: "Bills to release", icon: "Banknote", section: "finance", nav: true, action: "finance.view", phase: 4 },
  { pattern: "/app/finance/release/[id]", label: "Release payment", icon: "Banknote", section: "finance", action: "release.initiate", phase: 4 },
  { pattern: "/app/finance/budgets", label: "Club budgets", icon: "PiggyBank", section: "finance", nav: true, action: "budget.adjust", phase: 4 },
  { pattern: "/app/finance/collections", label: "Class collections", icon: "IndianRupee", section: "finance", nav: true, action: "collections.view", phase: 7 },

  // Admin
  { pattern: "/app/admin/users", label: "Users & roles", icon: "UserCog", section: "admin", nav: true, action: "users.manage", phase: 8 },
  { pattern: "/app/admin/inventory", label: "Central store", icon: "Warehouse", section: "admin", nav: true, action: "inventory.admin", phase: 5 },
  { pattern: "/app/admin/inventory/[id]", label: "Item", icon: "Warehouse", section: "admin", action: "inventory.admin", phase: 5 },
  { pattern: "/app/admin/classes", label: "Manage classes", icon: "GraduationCap", section: "admin", nav: true, action: "classes.admin", phase: 7 },
  { pattern: "/app/admin/audit", label: "Audit log", icon: "ScrollText", section: "admin", nav: true, action: "audit.view", phase: 8 },
  { pattern: "/app/admin/config", label: "Config", icon: "Settings", section: "admin", nav: true, action: "config.edit", phase: 8 },
];

export const SECTION_LABEL: Record<NavSection, string> = {
  explore: "Explore",
  mine: "For you",
  workspace: "Workspace",
  leadership: "Leadership",
  finance: "Finance",
  admin: "Admin",
};

function toRegex(pattern: string): RegExp {
  const src = pattern.replace(/\[[^\]]+\]/g, "[^/]+");
  return new RegExp(`^${src}/?$`);
}

/** Find the route definition for a concrete path. Static segments win over dynamic ones. */
export function matchRoute(path: string): RouteDef | undefined {
  const matches = ROUTES.filter((r) => toRegex(r.pattern).test(path));
  return matches.sort((a, b) => (a.pattern.match(/\[/g)?.length ?? 0) - (b.pattern.match(/\[/g)?.length ?? 0))[0];
}

export function isActive(pattern: string, path: string): boolean {
  if (pattern === "/" || pattern === "/app") return path === pattern;
  return path === pattern || path.startsWith(pattern + "/");
}
