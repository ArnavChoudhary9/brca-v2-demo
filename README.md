# BRCA Portal: clickable prototype

Frontend-only prototype of the BRCA (IIT Delhi) portal. All data is mock and lives in the browser
(localStorage). See [KT-prototype.md](KT-prototype.md) for the brief and [PLAN.md](PLAN.md) for the build plan.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run smoke    # fixture + scoring checks
npm run build    # production build
```

## Using the demo

- **Role switcher** (top right): become any of ~25 mock people (GSec, Finance A/B, club secys…).
- **Reset demo data**: same menu (or the `/demo` page); restores all fixtures.
- **Demo flows**: `/demo` lists the 20 flows with Start buttons that pick the right person and open step 1.
- The app always runs at a fixed demo time: **7 Dec 2026, 6:00 PM IST**.

## Deploy

Push to GitHub and import the repo in Vercel (framework: Next.js, no env vars).

## Where things live

| Path | What |
|---|---|
| `src/mock/` | Typed fixtures (KT §7) |
| `src/store/` | Zustand demo store (persisted), actions emit audit + notifications |
| `src/lib/can.ts` | Permission table used by sidebar, buttons and route guards |
| `src/lib/scoring.ts` | Points ×100 integer maths, shared ranks, reallocation |
| `src/lib/routes.ts` | Sitemap registry (nav, guards, phase placeholders) |
| `src/lib/workflow.ts` | Approval engine: apply/preview submissions, diffs, snapshots, 48 h/96 h ageing |
| `src/store/workflow.ts` | Submission lifecycle actions (table at the top of the file) |
| `src/components/approvals/` | DiffView, ImpactPreview, ApprovalTimeline, age/countdown badges, approval drawer |
| `src/components/workspace/` | Competition form, weights editor |
| `scripts/smoke-workflow.ts` | Drives flows 4–7 through the real store and checks the invariants |
| `src/lib/money.ts`, `src/store/money.ts` | Bill tiers, step → role mapping, budget summary; bill lifecycle actions (table at the top) |
| `src/lib/inventory.ts`, `src/store/inventory.ts` | Holders, conditions, overdue; borrow / stock check / write-off actions |
| `src/components/money/` | Budget bar, bill row, bill approval timeline |
| `src/components/inventory/` | Item detail (QR, history, move/condition/write-off), borrow request card |
| `scripts/smoke-money.ts` | Drives flows 8–13 (bills, release, borrowing, stock check, write-off) through the store |
| `src/store/admin.ts` | Class enrolment/refund, role assignments, config, tenure setup/handover/close, corrections, block sealing |
| `src/lib/integrity.ts` | Re-derives Merkle roots and block hashes for the `/integrity` Verify button |
| `src/lib/classes.ts`, `src/components/classes/` | Seats left, who can enrol; demo checkout dialog |
| `src/components/tenures/` | Correction-after-Final dialog |
| `scripts/smoke-admin.ts` | Drives flows 2, 16, 17, 19, 20 (classes, handover, corrections, integrity, account linking) |
| `src/lib/collab.ts`, `src/store/collab.ts` | Note visibility, room access, notification kinds; note / room / preference actions (table at the top) |
| `src/components/rooms/` | Member picker and the end-to-end encrypted badge |
| `src/lib/demo-flows.ts` | The 20 `/demo` flows: who starts, where, and the steps |
| `scripts/smoke-collab.ts` | Drives flows 14 and 15, checks preferences, and that every fixture notification and `/demo` link opens for its user |
| `src/lib/comp.ts` | Public competition helpers (date windows, result rows) |
| `src/components/shared/` | Badges, guards, markdown (react-markdown + remark-gfm), rank, empty/missing states |
| `src/components/public/` | Competition card, standings tabs, trophy chart (recharts), filters |
| `src/app/` | Pages (Next App Router) |
