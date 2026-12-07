# KT: BRCA Portal — Clickable Frontend Prototype

> Give this file to Claude Code. Goal: build a **clickable, frontend-only prototype** as fast as possible that shows **every page and every user flow** of the BRCA portal. No real auth, no backend, no payments, no crypto. Everything is mock data + a role switcher. It must *look* real enough to demo to the Faculty-in-Charge and faculty president.

---

## 1. What the project is

**BRCA = Board for Recreation and Creative Activities, IIT Delhi.** It runs inter-hostel cultural competitions across many clubs (music, dance, drama, fine arts, literary, etc.). Hostels compete; clubs organise.

The real portal (built later with FastAPI + Postgres) will replace an old Next.js + MySQL site. It covers:

1. **Competitions, points, standings, calendar** (public + admin)
2. **People and roles** (secretaries, GSec, DGSec, FIC, Finance, Admin, hostel cultural secretaries)
3. **Approvals** for every change (draft → pending → approved / rejected / withdrawn)
4. **Money**: per-club budgets, bills, tiered approval, payment release (to vendor, or reimbursement to secy)
5. **Inventory**: items, location, condition, borrowing/sharing
6. **Paid classes** (Razorpay collection; guests incl. parents can pay)
7. **Notes**, **E2E-encrypted issue rooms**, **notifications**, **tamper-proof audit log**

The prototype must show the **user-facing side of all of these**.

---

## 2. Prototype scope and rules

### Build
- **React + Vite + TypeScript**
- **TanStack Router** (file-based routes), **TanStack Query** (wrap mock fetchers with a fake 200–400 ms delay so loading states show), **TanStack Table** for tables
- **shadcn/ui + Tailwind**, **lucide-react** icons, **recharts** for small charts, **sonner** for toasts
- **Mobile-first**: every page must work at 375 px width. Sidebar collapses to a sheet/drawer on mobile.

### Fake everything
- **No real login.** A **Role switcher** (dropdown in the top bar, always visible) picks the current user. Also a fake `/login` page with "Sign in with IITD Kerberos" and "Continue with Google" buttons that just set a role.
- **Mock data** in `src/mock/*.ts` (typed fixtures). See §7.
- **State**: a small Zustand (or React context) store seeded from fixtures and persisted to `localStorage`, so approving a bill or submitting results actually changes what other roles see. Add a "Reset demo data" button in the role menu.
- **Every action** gives a toast and, where relevant, creates a notification + audit entry in the store.
- Things that are "real systems" later (Razorpay, Kerberos, encryption, blockchain anchoring, email/push) are **UI only**: show the screens, badges and states, fake the result.

### Depth: show, don't complete
The goal is to show **how every page looks and how every user flow goes**, not finished features. Wire up the **major interactions** (submit, approve, release, borrow, enrol, etc.) so the flows click through. Minor interactions (sorting, editing every field, validation edge cases, settings that don't affect a flow) can be static or a toast saying "Coming soon". A page that only displays mock data is fine.

### Do NOT build
Backend, real auth, real permissions engine, real payments, real encryption, real file upload processing, real email. Don't spend time on tests beyond a smoke check.

### Permission check (fake but central)
Write one helper `can(role, action, resource?)` in `src/lib/can.ts` with a simple table. Use it everywhere to hide/disable buttons and guard routes (show a friendly "You don't have access" page). This demos the access model.

---

## 3. Roles (the role switcher list)

| Role | Login | Who | Can do (prototype) |
|---|---|---|---|
| Public | none | anyone | View home, comps, standings, calendar, clubs, hostels, announcements, audit integrity page |
| Guest | Google | parents, outsiders, students via Google | Public + download comp data (CSV), browse/enrol/pay paid classes, own notifications |
| IITD member | Kerberos | any student | Guest + profile, linked logins, register for comps (if online entry), view own items borrowed |
| Hostel cultural secretary | Kerberos | one per hostel | Member + hostel dashboard, hostel team entries, hostel inventory, borrow requests |
| Club secretary | Kerberos | per club | Create/edit comps (as drafts), enter results, propose point allocation, club budget, raise bills, club inventory, notes, issue rooms |
| Admin | Kerberos (multiple people) | BRCA admin staff | Users & roles, tenures, inventory store, config, audit log |
| Finance | Kerberos (multiple people) | finance team | Bills queue, release payments (vendor/reimbursement) with second-person confirm, record UTR, paid-class collections |
| DGSec | Kerberos | deputy GSec | Same as GSec, but a GSec decision overrides DGSec's (show "Overridden by GSec" badge) |
| GSec | Kerberos | General Secretary | Approve submissions, allocations, bills (up to tier), tenures/handover, write-offs, rooms |
| FIC | Kerberos | Faculty-in-Charge | Highest approval tier for bills, oversight dashboard, read everything, final sign-off |

Mock one named person per role (plus 2 Finance, 2 Admin, 3 club secys, 2 hostel secys so you can switch between them). The role switcher shows `Name · Role · Club/Hostel`.

Show an **"MFA recommended"** banner on Admin/Finance/GSec/DGSec/FIC dashboards with a fake "Set up passkey" flow (just a dialog + success toast).

---

## 4. Domain rules to implement in mock calculations

Put these in `src/lib/scoring.ts` and use them for standings. Use **integer arithmetic** (store points ×100) to avoid float drift.

- **Club trophy = 100 points**, split across that club's competitions in the tenure (e.g. Music: Solo 30, Band 40, Quiz 30). Allocation must sum to exactly 100.
- **Scoring methods per competition:**
  - **Normalised**: `earned = round_half_up_2dp(hostelScore / topScore × weight)`
  - **Positions**: a share table, e.g. 1st 100%, 2nd 70%, 3rd 50%, 4th 30%, participation 10% of weight.
- **Club standings** = sum of earned points per hostel within that club's comps.
- **BRCA Trophy** = sum of all club trophy points per hostel.
- **Shared ranks**: ties get the same rank, next rank skips (1, 2, 2, 4).
- **Comp states**: Draft → Scheduled → Live → Results pending approval → Final; or **Cancelled**.
- **Cancellation / reallocation**: when a comp is cancelled, the system **pre-fills a proportional split** of its weight to the club's remaining comps; the secy can edit; GSec/DGSec approves. If nobody acts in 7 days the default is applied (show a countdown badge).
- **New tenure**: starts with a draft allocation copied from last year; comps link across years as a "series".
- **Approval engine**: every change by a secy is a **submission** with states Draft → Pending → Approved / Rejected / Withdrawn. Approver sees a **diff** (before/after) and an **impact preview** ("Hostel X moves 3rd → 2nd").
- **Corrections after Final**: need a reason (min 10 chars); create a new version; standings snapshot updated with a new hash.
- **Standings snapshots**: each approval creates a snapshot with a fake SHA-256 (any random hex is fine) shown in the UI.
- **Tenure states**: Upcoming, Active, Archive, Completed. Handover: GSec closes tenure, old role assignments end, new holders assigned.

### Money rules
- Each club has a **budget** per tenure (allocated / committed / spent / remaining).
- **Bill tiers** (threshold is still open; use these as placeholders and show them in config): ≤ ₹5,000 GSec or DGSec; ₹5,001–₹25,000 GSec + Finance check; > ₹25,000 also FIC.
- Bill states: Draft → Submitted → Approved (per tier) → Ready for release → Released (UTR recorded) / Rejected / Returned for changes.
- **Release modes**: (a) **Direct to vendor** (vendor name, bank/UPI masked), (b) **Reimbursement to secy** (secy paid already; upload proof).
- **Two-person rule**: one Finance user initiates release, a *different* Finance user confirms. If the same user tries, show an error.
- **Paid classes are separate**: money *coming in* via Razorpay, never mixed with bills.

### Inventory rules
- Item: name, category, QR tag ID, **holder** (Store / Hostel / Club / Person), **place** (e.g. "SAC Room 204, Shelf B"), **condition** (New / Good / Fair / Needs repair / Unusable, with photo), value, history.
- **Borrowing**: request → holder approves → handed over (condition noted) → returned (condition noted). Overdue badge.
- **Semester stock check**: list to tick off; mismatches flagged.
- **Write-off**: needs GSec/DGSec approval.

---

## 5. Sitemap (all pages to build)

Layout: top bar (logo "BRCA IIT Delhi", search, notifications bell with count, role switcher, avatar). Signed-in roles get a left sidebar whose items depend on `can()`.

### Public (no login)
| Route | Page | Contents |
|---|---|---|
| `/` | Home | Hero, BRCA Trophy top-5 card, upcoming comps (next 7 days), latest results, announcements, "Live now" strip |
| `/competitions` | Competitions list | Filters: club, status, date, hostel; cards/table toggle |
| `/competitions/$id` | Competition detail | Info, rules, venue, schedule, weight (points), scoring method, results table (if final), cancelled banner if cancelled, "Download results CSV" (Guest+) |
| `/standings` | BRCA Trophy | Overall table with shared ranks, per-club tabs, small bar chart, snapshot hash + "as of" time |
| `/standings/$club` | Club trophy | Comps with weights, hostel points per comp |
| `/calendar` | Calendar | Month / week / list views, colour per club, click → comp |
| `/clubs`, `/clubs/$id` | Clubs | Secretaries, comps this tenure, trophy table |
| `/hostels`, `/hostels/$id` | Hostels | Rank, points by club, results history, cultural secy |
| `/announcements` | Announcements | List + detail |
| `/tenures` | Tenures | Timeline of years, past winners, archive links |
| `/integrity` | Audit integrity | Latest log block, block chain list (block #, entries, Merkle root, prev hash), "Anchored to Bitcoin via OpenTimestamps" badge, "Verify" button (fake ✓) |
| `/login` | Sign in | Kerberos button, Google button, note "Google = guest access" |

### Guest / member
| Route | Page |
|---|---|
| `/classes` | Paid classes catalogue (instructor, schedule, fee, seats left) |
| `/classes/$id` | Class detail → **Enrol** → fake **Razorpay checkout modal** (looks like a payment sheet: UPI/Card tabs, "Pay ₹X") → success page with receipt ID |
| `/me` | Profile, **linked logins** (Kerberos ✓, Google ✓, "Link another"), MFA/passkeys section, my enrolments, my borrowed items |
| `/notifications` | Inbox: tabs All / Action needed / My items / Affects me / Rooms / Security; mark read; **preferences** page with per-kind channel toggles (Inbox, Email, Push) — "Action needed" and "Security" can't be turned off (disabled toggles with tooltip) |

### Secretary workspace (`/app/...`)
| Route | Page |
|---|---|
| `/app` | Role dashboard (cards differ per role, see §6) |
| `/app/competitions` | My club's comps; "New competition" |
| `/app/competitions/new`, `/$id/edit` | Form: name, club, date/time, venue, scoring method, weight, rules (rich text), eligibility, online entry toggle. Save as draft / Submit for approval |
| `/app/competitions/$id/results` | **Results editor**: table of hostels, score or position, live preview of earned points and standings change. Submit for approval |
| `/app/competitions/$id/cancel` | Cancel dialog with reason → shows **auto-proposed reallocation** |
| `/app/allocation` | **Allocation editor**: club's comps with weight sliders/inputs, sum must = 100 (red/green indicator), compare with last year, submit |
| `/app/submissions` | My submissions with states; withdraw pending ones |
| `/app/budget` | Club budget: allocated/committed/spent/remaining bar, bills list |
| `/app/bills/new` | Raise bill: title, comp/event link, vendor, amount, items, upload invoice (fake), **release mode** (vendor / reimburse me) |
| `/app/bills/$id` | Bill detail: **approval timeline** (who, when, tier), comments, status, UTR once released |
| `/app/inventory` | Items held by my club/hostel; borrow requests in/out |
| `/app/notes` | **Notes**: list + editor (markdown), share with person/club/role, private by default, tags, pinned |
| `/app/rooms` | **Issue rooms** list (open/closed) |
| `/app/rooms/$id` | Chat view with 🔒 "End-to-end encrypted" badge, members list, **Add member** (any mix: secys, GSec, DGSec, admins), **Close room** (with resolution note), closed rooms read-only |

### Leadership (GSec / DGSec / FIC)
| Route | Page |
|---|---|
| `/app/approvals` | **Approval queue**: tabs Submissions / Allocations / Bills / Write-offs; each item opens a drawer with **diff** (old vs new, highlighted) + **impact preview** + Approve / Reject (reason) / Return. DGSec decisions show "Can be overridden by GSec"; GSec sees "Override" on DGSec-approved items |
| `/app/tenures` | Tenures: create next tenure (copies last year's allocation as draft), **handover wizard** (step 1 review open items, step 2 assign new holders, step 3 close tenure → old assignments end), corrections with reason ≥ 10 chars |
| `/app/oversight` (FIC) | Overview: total budget vs spent by club, bills awaiting FIC, recent overrides, open rooms count, integrity status |

### Finance
| Route | Page |
|---|---|
| `/app/finance/bills` | Bills ready for release; filter by mode/club/amount |
| `/app/finance/release/$id` | **Release flow**: shows payee (vendor or secy), amount, approvals; "Initiate release" → second Finance user must "Confirm" (switch role to the other Finance person to demo) → enter **UTR** → Released |
| `/app/finance/budgets` | Set/adjust club budgets per tenure (needs GSec approval) |
| `/app/finance/collections` | Paid-class collections: payments list, status (captured/refunded), totals per class, export CSV |

### Admin
| Route | Page |
|---|---|
| `/app/admin/users` | Users table, roles, linked logins, MFA status; **Assign role** dialog (role + scope club/hostel + tenure dates) |
| `/app/admin/inventory` | Central store: all items, filters by holder/place/condition, **item detail** (photo, QR code, history timeline, move/transfer, change condition), **stock check** mode, write-off request |
| `/app/admin/classes` | Create/edit paid classes |
| `/app/admin/audit` | **Audit log**: table (time, actor, role, action, resource, before/after), filter; each row shows its log block # ; link to `/integrity` |
| `/app/admin/config` | Bill tier thresholds, reallocation default days (7), scoring share table, notification escalation (48 h resend, 96 h escalate) |

### Hostel cultural secretary
| Route | Page |
|---|---|
| `/app/hostel` | Hostel dashboard: rank, points by club, upcoming comps, team entries (if online entry), hostel items, borrow requests |

---

## 6. User flows to make clickable (demo scripts)

Each flow should be doable end-to-end by switching roles. Add a `/demo` page listing these flows with "Start" buttons that set the role and navigate to step 1.

1. **Visitor checks standings** (Public): Home → Standings → Club tab → Competition → Calendar.
2. **Parent pays for a class** (Guest): Login with Google → Classes → Class → Enrol → Razorpay modal → Success → shows in `/me`.
3. **Guest downloads comp data**: Competition detail → Download CSV (Public sees "Sign in to download").
4. **Secy creates a comp**: Club secy → New competition → Submit → GSec sees it in Approvals → Approve → appears on public calendar.
5. **Secy enters results**: Results editor → preview standings impact → Submit → GSec approves (diff + impact) → standings update with new snapshot hash → hostel secys get notification.
6. **Cancel a comp + reallocation**: Secy cancels → system proposes proportional split → secy edits → GSec approves → club weights still sum to 100, standings recompute.
7. **DGSec vs GSec override**: DGSec rejects a submission → GSec overrides and approves → badge "Overridden by GSec" + notification to DGSec.
8. **Bill to vendor**: Secy raises ₹18,000 bill (vendor mode) → GSec approves → Finance checks → Finance A initiates release → Finance B confirms → UTR entered → secy notified, budget "spent" updates.
9. **Reimbursement**: Secy raises ₹3,200 bill (reimburse me) with receipt → GSec/DGSec approves → Finance releases to secy.
10. **Large bill to FIC**: ₹40,000 bill → GSec → Finance → **FIC** approves → release.
11. **Two-person rule fail**: Finance A tries to confirm own release → blocked with explanation.
12. **Borrow an item**: Hostel secy searches inventory → requests "Yamaha keyboard" from Music club → club secy approves → handover (condition Good) → return (condition Fair + note) → history updated.
13. **Stock check + write-off**: Admin starts semester stock check → marks item missing → write-off request → GSec approves.
14. **Issue room**: Secy opens room "Venue clash for Dance comp" → adds GSec + Admin → messages → GSec closes with resolution.
15. **Notes**: GSec writes meeting note → shares with all club secys → secy sees it.
16. **Handover / new tenure**: GSec → Tenures → Create 2027–28 (copies allocations) → Handover wizard → close 2026–27 → old secy role shows "ended".
17. **Correction after final**: GSec corrects a final result with reason → new version + new snapshot hash → audit entry.
18. **Notifications & escalation**: Show an approval item with "Reminder sent (48 h)" and another with "Escalated to GSec (96 h)".
19. **Audit integrity**: Admin → Audit log → click entry → its block → `/integrity` → Verify ✓.
20. **Account linking / MFA**: Member → `/me` → link Google → set up passkey dialog.

---

## 7. Mock data spec (`src/mock/`)

- **Tenure**: 2026–27 (Active), 2025–26 (Completed, with final standings), 2027–28 (Upcoming, empty).
- **Hostels (13)**: Aravali, Girnar, Himadri, Jwalamukhi, Kailash, Karakoram, Kumaon, Nilgiri, Satpura, Shivalik, Udaigiri, Vindhyachal, Zanskar. (Use these names; mark which are girls' hostels if you want, not required.)
- **Clubs (8)**: Music, Dance, Dramatics, Fine Arts, Literary, Debating, Quizzing, Photography & Films (PFC). Each with 1 secy (2 for some), colour, icon.
- **Competitions**: 3–5 per club (≈30 total), weights summing to 100 per club; mix of statuses (6 final with results, 4 live/scheduled this week, 1 cancelled with pending reallocation, rest scheduled across Dec 2026 – Mar 2027). Mix of normalised and positions methods.
- **Results**: realistic scores for finals so standings look competitive (close ties to show shared ranks).
- **People**: ~25 named users across roles (use generic Indian names; Kerberos IDs like `cs1210001`).
- **Budgets**: per club ₹40k–₹1.5L; ~15 bills across all states and both release modes, amounts spanning all tiers.
- **Inventory**: ~40 items (instruments, speakers, costumes, cameras, easels, props) across holders/places/conditions; 3 active borrows (1 overdue).
- **Paid classes**: 4 (Guitar basics, Western dance, Photography workshop, Sketching) with enrolments/payments.
- **Notifications**: ~20 per role across kinds.
- **Notes**: 6; **Rooms**: 3 open, 2 closed with messages.
- **Audit**: ~60 entries grouped into ~8 log blocks with fake hashes; last anchor "2 h ago".
- **Announcements**: 5.

Keep fixtures typed with types in `src/types.ts` matching these entities so they can later be swapped for the real FastAPI.

---

## 8. Look and feel

- Clean, institutional, modern. Light mode default, dark mode toggle.
- Palette (from the faculty deck): deep plum `#2B1B3D` (primary/nav), warm off-white `#F7F4EE` (background), amber `#E8A33D` (accent/highlights), bronze `#9A5B12` (secondary). Club colours for chips/calendar.
- Fonts: **Public Sans** for UI, **EB Garamond** for big headings/hero.
- Status badges with consistent colours: Draft (grey), Pending (amber), Approved/Final (green), Rejected/Cancelled (red), Released (blue).
- Empty states, loading skeletons, and "no access" page all designed (they're part of the demo).
- Every money value in ₹ with Indian grouping (₹1,25,000). Dates in IST.

---

## 9. Suggested project structure

```
src/
  routes/            # TanStack file routes (mirrors §5)
  components/
    layout/          # TopBar, Sidebar, RoleSwitcher, MobileNav
    shared/          # StatusBadge, DiffView, ImpactPreview, ApprovalTimeline, Money, EmptyState, NoAccess
    comps/ standings/ money/ inventory/ classes/ rooms/ notes/ notifications/ audit/
  mock/              # fixtures
  store/             # demo store (Zustand + persist), actions that also emit notifications + audit
  lib/               # can.ts, scoring.ts, format.ts, fakeApi.ts (Query fetchers w/ delay)
  types.ts
```

---

## 10. Build order (fastest path to a demo)

1. Scaffold (Vite, Router, Query, shadcn, Tailwind, theme), layout, role switcher, `can()`, demo store, fixtures.
2. Public pages: Home, Competitions, Comp detail, Standings, Calendar, Clubs, Hostels.
3. Secy: comp form, results editor, allocation editor, submissions. Leadership: approval queue with diff + impact.
4. Money: budget, raise bill, bill detail timeline, Finance release (two-person + UTR), FIC tier.
5. Inventory: search, item detail, borrow flow, stock check, write-off.
6. Notifications inbox + prefs, Notes, Issue rooms.
7. Paid classes + fake Razorpay, `/me` with linked logins + MFA.
8. Admin: users/roles, audit log, `/integrity`, config. Tenures + handover wizard.
9. `/demo` page with the 20 flows. Polish mobile, empty/loading states.

## 11. Done when
- [ ] Every route in §5 exists and renders with mock data at desktop and 375 px.
- [ ] All 20 flows in §6 complete end-to-end by switching roles, and state persists across role switches.
- [ ] Hidden/disabled actions follow `can()`; direct URL to a forbidden page shows NoAccess.
- [ ] Standings math follows §4 (100 per club, shared ranks, reallocation keeps 100).
- [ ] "Reset demo data" restores fixtures.
- [ ] `npm run build` passes; deployable as a static site (e.g. `npm run preview` or any static host).
