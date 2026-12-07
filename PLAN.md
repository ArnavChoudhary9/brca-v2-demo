# BRCA Portal Prototype: Build Plan

Source: [KT-prototype.md](KT-prototype.md). This plan turns the KT into a build sequence. The only big change is the stack: we use **Next.js** (not Vite + TanStack Router) so the app deploys on **Vercel** with no extra setup. Everything else in the KT stays the same: frontend only, mock data, role switcher, all pages, all 20 flows.

---

## 1. Stack (adapted from KT §2)

| Concern | KT says | We use | Why |
|---|---|---|---|
| Framework | React + Vite | **Next.js 16 (App Router) + React + TypeScript** | Native Vercel deploy. Cache Components is turned off (everything renders from browser state) |
| Routing | TanStack Router (file routes) | **Next App Router** (file routes in `src/app/`) | Same idea, built in. `$id` becomes `[id]` |
| Data fetching | TanStack Query + fake delay | **TanStack Query** wrapping store reads with 200–400 ms delay | Same as KT; loading skeletons show |
| Tables | TanStack Table | **TanStack Table** | Same |
| UI | shadcn/ui + Tailwind | **shadcn/ui + Tailwind v4** | Same |
| Icons / charts / toasts | lucide, recharts, sonner | Same | |
| State | Zustand + localStorage | **Zustand + `persist`** | Same. State survives role switches and reloads |
| Theme | light default, dark toggle | **next-themes** | Standard for Next |
| Fonts | Public Sans, EB Garamond | **`next/font/google`** | Self-hosted, no layout shift |
| Package manager | npm | **npm** | `npm run build` as in KT §11 |

**Rendering model:** every page that reads demo state is a client component (`"use client"`), because the state lives in the browser. We deploy as a normal Next app on Vercel (not `output: "export"`), so dynamic routes like `/competitions/[id]` work for items created at runtime during a demo.

**Hydration:** the Zustand store loads from localStorage only in the browser. A small `<StoreGate>` shows skeletons until the store has rehydrated, so there are no server/client mismatch errors.

**Demo clock:** fixtures run Dec 2026 – Mar 2027. We use a fixed "demo now" (`2026-12-07 18:00 IST`) in `src/lib/clock.ts` so "Live now", "next 7 days", "overdue", "2 h ago" and countdowns always look right, whatever day the demo happens. All dates format in IST.

---

## 2. Project structure

```
src/
  app/                          # Next App Router: URLs mirror KT §5
    layout.tsx                  # fonts, theme, QueryClient, Toaster, AppShell
    page.tsx                    # /
    competitions/ standings/ calendar/ clubs/ hostels/
    announcements/ tenures/ integrity/ login/ demo/
    classes/ me/ notifications/
    app/                        # /app/... workspace (secretary, leadership, finance, admin, hostel)
  components/
    ui/                         # shadcn generated
    layout/                     # TopBar, Sidebar, MobileNav (Sheet), RoleSwitcher, ThemeToggle, AppShell
    shared/                     # StatusBadge, Money, DateIST, DiffView, ImpactPreview, ApprovalTimeline,
                                # EmptyState, NoAccess, Guard, PageHeader, HashChip, MfaBanner, Skeletons
    comps/ standings/ money/ inventory/ classes/ rooms/ notes/ notifications/ audit/ tenures/
  mock/                         # typed fixtures (KT §7)
  store/                        # Zustand store, slices, actions (each action → toast + notification + audit)
  lib/
    can.ts                      # permission table: can(role, action, resource?)
    scoring.ts                  # points ×100 integer maths, shared ranks, reallocation
    format.ts                   # ₹ Indian grouping, IST dates, relative time
    clock.ts                    # fixed demo "now"
    hash.ts                     # fake SHA-256 / Merkle root generator
    fakeApi.ts                  # Query fetchers with 200–400 ms delay
    csv.ts                      # client-side CSV download
  types.ts                      # entity types, shaped for the future FastAPI
```

Note: the workspace lives at URL `/app`, so its folder is `src/app/app/`. That double "app" is expected.

---

## 3. Core building blocks (built first, used everywhere)

### 3.1 Types (`src/types.ts`)
`Tenure, Hostel, Club, User, RoleAssignment, Competition, CompResult, Allocation, Submission, StandingsSnapshot, Budget, Bill, BillApproval, Release, InventoryItem, ItemEvent, BorrowRequest, StockCheck, WriteOff, PaidClass, Enrolment, Payment, Note, Room, RoomMessage, Notification, NotificationPrefs, AuditEntry, LogBlock, Announcement, Config`.

### 3.2 Roles and `can()` (`src/lib/can.ts`)
Roles: `public, guest, member, hostel_secy, club_secy, admin, finance, dgsec, gsec, fic`.
One table maps role → allowed actions (e.g. `comp.create`, `results.submit`, `approval.decide`, `approval.override`, `bill.raise`, `bill.approve.tier1/2/3`, `release.initiate`, `release.confirm`, `inventory.manage`, `writeoff.approve`, `audit.view`, `users.assign`, `csv.download`, `class.enrol` …). Scoped checks use the optional `resource` (e.g. a club secy can only edit their own club's comps).
Used by: the sidebar (which items show), buttons (hidden or disabled with a tooltip), and `<Guard action=…>` on every `/app/*` page, which shows the designed **NoAccess** page.

### 3.3 Demo store (`src/store/`)
- One Zustand store with slices, seeded from `src/mock/*`, persisted to localStorage under a versioned key.
- `currentUserId` drives the role. The role switcher lists ~25 mock people as `Name · Role · Club/Hostel`.
- Each mutating action calls a shared `emit()` helper that (1) adds an **audit entry** (actor, role, action, resource, before/after) into the current log block, (2) creates **notifications** for the affected users, and (3) the UI fires a **sonner toast**.
- **Reset demo data** in the role menu restores the fixtures.

### 3.4 Scoring (`src/lib/scoring.ts`, KT §4)
- All points stored as integers ×100 (100.00 pts = 10000).
- **Normalised:** `earned = roundHalfUp(hostelScore × weight × 100 / topScore)`, all in integer maths.
- **Positions:** share table from config (1st 100%, 2nd 70%, 3rd 50%, 4th 30%, participation 10%).
- Club standings = sum per hostel over that club's comps. BRCA Trophy = sum of club points.
- **Shared ranks:** 1, 2, 2, 4.
- **Reallocation:** a cancelled comp's weight is split across the remaining comps in proportion to their weights, using largest-remainder rounding so the total is exactly 100.
- `impactPreview(before, after)` → lines like "Girnar moves 3rd → 2nd".
- Every approval that changes standings creates a **snapshot** with a fake SHA-256 and an "as of" time.

### 3.5 Shared components
StatusBadge (fixed colours: Draft grey, Pending amber, Approved/Final green, Rejected/Cancelled red, Released blue), Money (₹1,25,000), DateIST, DiffView (before/after with highlights), ImpactPreview, ApprovalTimeline, HashChip, EmptyState, NoAccess, loading skeletons, MfaBanner + passkey dialog, CountdownBadge.

### 3.6 Look and feel (KT §8)
Tailwind theme tokens: plum `#2B1B3D` (primary/nav), off-white `#F7F4EE` (background), amber `#E8A33D` (accent), bronze `#9A5B12` (secondary), plus a dark palette. One colour per club for chips and the calendar. Public Sans for UI, EB Garamond for hero and big headings. Mobile first: every page must work at 375 px; the sidebar becomes a Sheet drawer on mobile and tables collapse to cards or scroll horizontally.

---

## 4. Mock data (KT §7) in `src/mock/`

| File | Contents |
|---|---|
| `tenures.ts` | 2025–26 Completed (final standings), 2026–27 Active, 2027–28 Upcoming (empty) |
| `hostels.ts` | 13 hostels: Aravali, Girnar, Himadri, Jwalamukhi, Kailash, Karakoram, Kumaon, Nilgiri, Satpura, Shivalik, Udaigiri, Vindhyachal, Zanskar |
| `clubs.ts` | 8 clubs: Music, Dance, Dramatics, Fine Arts, Literary, Debating, Quizzing, PFC, each with a colour and icon |
| `users.ts` | ~25 people: 1 per role, plus 2 Finance, 2 Admin, 3 club secys, 2 hostel secys; Kerberos IDs like `cs1210001`; linked logins and MFA status |
| `competitions.ts` | ~30 comps, weights summing to 100 per club; 6 Final with results, 4 Live/Scheduled this week, 1 Cancelled with pending reallocation (countdown), rest Dec 2026 – Mar 2027; both scoring methods; 2025–26 series links |
| `results.ts` | Realistic, close scores, including deliberate ties to show shared ranks |
| `submissions.ts` | Pending items for the approval queue, incl. one DGSec-rejected (for the override flow), one with "Reminder sent (48 h)", one "Escalated to GSec (96 h)" |
| `budgets.ts`, `bills.ts` | Budgets ₹40k–₹1.5L per club; ~15 bills across every state, both release modes, all 3 tiers (incl. the ₹18,000, ₹3,200 and ₹40,000 demo bills, ready to raise or mid-flow) |
| `inventory.ts` | ~40 items (instruments, speakers, costumes, cameras, easels, props), mixed holders, places, conditions; 3 active borrows (1 overdue); "Yamaha keyboard" with Music club |
| `classes.ts` | 4 classes (Guitar basics, Western dance, Photography workshop, Sketching), enrolments and payments (captured/refunded) |
| `notifications.ts` | ~20 per role across kinds (Action needed, My items, Affects me, Rooms, Security) |
| `notes.ts`, `rooms.ts` | 6 notes; 3 open + 2 closed rooms with messages |
| `audit.ts` | ~60 entries in ~8 log blocks (block #, Merkle root, prev hash), last anchor "2 h ago" |
| `announcements.ts` | 5 |
| `config.ts` | Bill tiers (≤ ₹5,000 / ₹5,001–₹25,000 / > ₹25,000), reallocation default 7 days, share table, escalation 48 h / 96 h |

---

## 5. Route map (KT §5 → Next files)

All under `src/app/`. Guard column = who gets in (others see NoAccess).

### Public
| URL | File | Notes |
|---|---|---|
| `/` | `page.tsx` | Hero, Trophy top-5, Live now strip, next 7 days, latest results, announcements |
| `/competitions` | `competitions/page.tsx` | Filters (club, status, date, hostel), cards/table toggle |
| `/competitions/[id]` | `competitions/[id]/page.tsx` | Info, rules, results, cancelled banner, CSV (Guest+, else "Sign in to download") |
| `/standings` | `standings/page.tsx` | Overall + per-club tabs, bar chart, snapshot hash |
| `/standings/[club]` | `standings/[club]/page.tsx` | Comp weights × hostel points grid |
| `/calendar` | `calendar/page.tsx` | Month / week / list, club colours |
| `/clubs`, `/clubs/[id]` | | Secys, comps, trophy table |
| `/hostels`, `/hostels/[id]` | | Rank, points by club, history, cultural secy |
| `/announcements`, `/announcements/[id]` | | List + detail |
| `/tenures` | | Timeline, past winners |
| `/integrity` | | Log blocks chain, OpenTimestamps badge, Verify ✓ |
| `/login` | | Kerberos / Google buttons → set role |
| `/demo` | | 20 flows with Start buttons (set role + navigate) |

### Guest / member
`/classes`, `/classes/[id]` (Enrol → fake Razorpay sheet → success), `/classes/success`, `/me`, `/notifications`, `/notifications/preferences`.

### Workspace `/app/*`
| URL | Guard |
|---|---|
| `/app` (dashboard; cards per role) | any signed-in workspace role |
| `/app/competitions`, `/new`, `/[id]/edit`, `/[id]/results`, `/[id]/cancel` | club secy (own club); leadership read |
| `/app/allocation`, `/app/submissions` | club secy |
| `/app/budget`, `/app/bills/new`, `/app/bills/[id]` | club secy; leadership/finance read bill detail |
| `/app/inventory` | club secy, hostel secy |
| `/app/notes`, `/app/rooms`, `/app/rooms/[id]` | secys, leadership, admin |
| `/app/approvals` | GSec, DGSec, FIC (+ Finance for bill checks) |
| `/app/tenures` | GSec (DGSec read) |
| `/app/oversight` | FIC |
| `/app/finance/bills`, `/release/[id]`, `/budgets`, `/collections` | Finance |
| `/app/admin/users`, `/inventory`, `/inventory/[id]`, `/classes`, `/audit`, `/config` | Admin |
| `/app/hostel` | Hostel secy |

---

## 6. Build phases

Each phase ends with a working, deployable build and a short check-in with you.

| # | Phase | Delivers | Flows unlocked |
|---|---|---|---|
| **0** | Scaffold | Next + TS + Tailwind v4 + shadcn, fonts, theme tokens, dark mode, git init, first Vercel-ready build | – |
| **1** | Foundation | `types.ts`, all fixtures, store + persist + `emit()`, `can()`, `scoring.ts`, `format.ts`, clock, AppShell (TopBar, Sidebar, mobile drawer, RoleSwitcher, Reset), Guard + NoAccess, shared components, `/login` | – |
| **2** | Public pages | Home, Competitions, Comp detail (+CSV), Standings, Club standings, Calendar, Clubs, Hostels, Announcements, Tenures | 1, 3 |
| **3** | Secretary + approvals | Comp form, results editor with live preview, cancel + reallocation, allocation editor, submissions, approval queue drawer (diff, impact, approve/reject/return, DGSec/GSec override, 48 h / 96 h badges), snapshots | 4, 5, 6, 7, 18 |
| **4** | Money | Budget, raise bill, bill detail timeline, tier routing, Finance queue, release flow (two-person rule + UTR), FIC oversight, finance budgets | 8, 9, 10, 11 |
| **5** | Inventory | Club/hostel inventory, borrow flow (request → approve → handover → return), admin store, item detail (QR, history, move, condition), stock check, write-off | 12, 13 |
| **6** | Collaboration | Notifications inbox + preferences, Notes (markdown, sharing, tags, pin), Issue rooms (E2E badge, members, close with resolution) | 14, 15 |
| **7** | Classes + profile | Classes catalogue, detail, Razorpay-style checkout, success/receipt, `/me` (linked logins, passkeys, enrolments, borrowed items), MFA banner, collections | 2, 20 |
| **8** | Admin + tenures | Users & assign role, audit log → block link, `/integrity` verify, config, admin classes, tenures + handover wizard, corrections after Final | 16, 17, 19 |
| **9** | Demo + polish | `/demo` page, hostel dashboard, role dashboards finalised, 375 px pass on every page, empty/loading states, `npm run build` clean, deploy | all |

---

## 7. Flow checklist (KT §6)

| # | Flow | Roles to switch | Phase |
|---|---|---|---|
| 1 | Visitor checks standings | Public | 2 |
| 2 | Parent pays for a class | Guest | 7 |
| 3 | Guest downloads comp CSV | Public → Guest | 2 |
| 4 | Secy creates comp → GSec approves → on calendar | Club secy → GSec | 3 |
| 5 | Secy enters results → GSec approves → new snapshot → hostel secys notified | Club secy → GSec → Hostel secy | 3 |
| 6 | Cancel comp + reallocation keeps 100 | Club secy → GSec | 3 |
| 7 | DGSec rejects → GSec overrides | DGSec → GSec | 3 |
| 8 | ₹18,000 vendor bill → GSec → Finance A → Finance B → UTR | Secy → GSec → Fin A → Fin B | 4 |
| 9 | ₹3,200 reimbursement | Secy → DGSec → Finance | 4 |
| 10 | ₹40,000 bill reaches FIC | Secy → GSec → Finance → FIC → Finance | 4 |
| 11 | Two-person rule blocks Finance A | Finance A | 4 |
| 12 | Borrow Yamaha keyboard (handover Good, return Fair) | Hostel secy → Music secy | 5 |
| 13 | Stock check → missing → write-off → GSec | Admin → GSec | 5 |
| 14 | Issue room opened, members added, closed | Secy → GSec | 6 |
| 15 | GSec note shared with all secys | GSec → Secy | 6 |
| 16 | Create 2027–28, handover wizard, close 2026–27 | GSec | 8 |
| 17 | Correction after Final → new version + hash + audit | GSec | 8 |
| 18 | 48 h reminder and 96 h escalation badges | GSec | 3 |
| 19 | Audit entry → block → `/integrity` → Verify ✓ | Admin | 8 |
| 20 | Link Google + set up passkey | Member | 7 |

---

## 8. Deploying to Vercel

1. `git init`, commit, push to a new GitHub repo.
2. In Vercel: **Add New → Project → import the repo**. Framework is detected as Next.js; no env vars needed.
3. Every push to `main` redeploys. (Or run `npx vercel` from the folder without GitHub.)

Since there is no backend, each viewer gets their own demo state in their browser; "Reset demo data" brings it back to the start.

---

## 9. Done when (KT §11, adapted)

- [x] Every route in §5 renders with mock data at desktop and 375 px.
- [ ] All 20 flows complete end-to-end by switching roles; state persists across switches and reloads.
- [x] Sidebar, buttons and routes follow `can()`; a forbidden URL shows NoAccess.
- [x] Standings maths: 100 per club, shared ranks, reallocation keeps 100.
- [x] "Reset demo data" restores fixtures.
- [ ] `npm run build` passes (done) and the app runs on Vercel (not deployed yet).

---

## 10. Things the KT leaves open (defaults chosen)

- **Bill tier thresholds**: KT placeholders used, editable in `/app/admin/config`.
- **Girls' hostels**: not marked (KT says optional).
- **Rich text for rules / notes**: Markdown textarea with preview rather than a full rich-text editor, to save time.
- **QR codes**: rendered client-side from the tag ID (small `qrcode` package).
- **Tests**: a smoke check only (build passes, key routes render), per KT §2.
- **Reallocation after a cancellation** (decided with the user, Phase 2): the cancelled comp's points are split across **all** the club's remaining comps in proportion to their weights, **including ones already final** (e.g. Mime 15 → Stage Play 47.06, Nukkad 35.29, Monoact 17.65). Finished standings recompute when the split is approved.
- **Points for a new competition** (Phase 3): the secretary sets its points in the form; on approval, events not yet held scale down proportionally (largest remainder) so the club still totals 100. Finished and live events keep their points. Editing a public comp can't change its points (use Allocation).
- **Who decides submissions**: GSec and DGSec only (`submission.decide`). FIC sees submissions read-only; Finance sees only the Bills tab.
- **Override**: GSec can override a DGSec *rejection* (the change applies, "Overridden by GSec" badge, DGSec notified). Overriding a DGSec approval would need an undo and is not offered.
- **Cancelling** is immediate and public; the proportional split goes for approval. One open reallocation per club at a time; the Allocation page opens it with a countdown to the default split. The automatic default split at the deadline is shown but not executed (the demo clock never reaches it).
- **48 h / 96 h badges** are computed from `submittedAt` and the demo clock, so new submissions age too.
- **Bill statuses** (Phase 4): `submitted` waits for GSec/DGSec; `approved` means at least one step is done and more are needed (Finance check, FIC); `ready_for_release` once every step for the amount's tier is done. An initiated release stays `ready_for_release` until the second Finance user confirms and the UTR is recorded, then it is `released` and counts as spent. Each step is decided only by its own roles (FIC can read the leadership step but not decide it).
- **Two-person rule**: the initiator can press Confirm (so the demo shows the block); the store refuses it, audits the attempt, and the page offers "Switch to the other Finance officer".
- **Returned bills** are edited and resubmitted; approvals start over.
- **Budget changes**: Finance proposes a new allocation as a `budget` submission; GSec/DGSec approve it in the Approvals queue.
- **Bill form demo presets**: "Fill a demo example" fills the ₹18,000 / ₹3,200 / ₹40,000 bills for flows 8–10.
- **Borrowing** (Phase 5): the holder (club secys, hostel secy, or Admin for the store) approves, hands over (condition noted) and records the return (condition + note). The item's place is saved at handover and restored on return. Overdue = handed over and past the due date.
- **Stock check**: items on loan are skipped; completing a check marks "missing" items as Missing and writes a history entry for every checked item. Missing items can then be written off.
- **Write-offs**: Admin or the holding club secy requests one as a `writeoff` submission (Approvals → Write-offs tab); approval marks the item Written off.
- **Paid classes** (Phase 7): checkout is a clearly labelled demo sheet (UPI / Card tabs with test values); paying creates a captured payment + enrolment and notifies Finance. Public visitors are sent to sign in; members-only classes refuse guests. Finance can refund (frees the seat). Class money never touches club budgets.
- **Role assignments**: assigning a role adds a `RoleAssignment` (active, or upcoming for next tenure) and notifies the person, but never changes their demo persona, so the role switcher keeps working.
- **Integrity**: Verify really recomputes every sealed block's Merkle root and hash from the stored entries and checks the prev-hash links (plus the standings snapshot chain). New actions go into the open block; Admin can "Seal block now" from the audit log.
- **Corrections after Final**: GSec applies them directly from Tenures & handover (no approval of their own change): reason ≥ 10 chars, results version + 1, new snapshot in the hash chain, audit entry, affected hostel and club secys notified. The public competition page shows the reason.
- **Tenure setup**: "Set up 2027–28" stores this year's weights as a draft allocation on the tenure (rescaled to 100 per club if a cancelled comp is still awaiting its split). No competition rows are created for the new tenure.
- **Handover / close**: step 2 names successors as upcoming assignments (staff carry over by default; "Suggest successors" fills student posts); step 3 freezes final standings and the winner, ends old assignments and activates the new ones. The rest of the app keeps showing 2026–27 data after closing (it's the demo's end state); Reset demo data starts over.
- **Notes** (Phase 6): private by default; shared with named people, clubs (their secretaries) or roles. Only the author edits or deletes; anyone who can see a note can pin it (shared flag, kept simple). Sharing notifies only people the note newly reaches.
- **Issue rooms**: members only. GSec, DGSec and FIC can open any room and **join** it (a system message shows they did); they can't read it before joining, to keep the E2E story. Any member adds members; GSec/DGSec/FIC members or the room's opener close it with a resolution (≥ 5 chars), after which it is read-only. The audit log records that a message was sent, never its text. Finance can use rooms (a fixture room includes Finance A).
- **Notification preferences**: per kind × channel (Inbox / Email / Push). Action needed and Security are locked on. Preferences are stored but don't filter the demo inbox (there is no real email or push).
- **Demo page** (Phase 9): `/demo` lists the 20 flows from `src/lib/demo-flows.ts`; Start switches person and opens step 1 (flow 6 uses MELA Quiz, since Dramatics already has the open Mime split). Reset demo data is on the page too.
- **Hostel dashboard**: rank, points by club, the next two weeks, team entries for online-entry comps (Enter team is UI only, kept for the visit), hostel items, and borrow requests in and out (lending controls work here as on Inventory).
- **Placeholders removed**: every sitemap route now has a real page, so the "coming in phase N" catch-alls are gone; unknown URLs get the designed 404.
- **Not done in Phase 9**: deploying to Vercel (waiting for the go-ahead).
