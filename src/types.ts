// Domain types for the BRCA portal prototype.
// Shaped so the mock fixtures can later be swapped for the real FastAPI responses.
// Conventions:
//   - IDs are strings.
//   - Timestamps are ISO strings (UTC); display is always in IST.
//   - Points, weights and scores are integers ×100 (e.g. 25.5 pts = 2550).
//   - Money is integer rupees.

export type ID = string;
export type ISODate = string;

// ───────────────────────── People & roles ─────────────────────────

export type Role =
  | "public"
  | "guest"
  | "member"
  | "hostel_secy"
  | "club_secy"
  | "admin"
  | "finance"
  | "dgsec"
  | "gsec"
  | "fic";

export type MfaStatus = "none" | "passkey" | "totp";

export interface User {
  id: ID;
  name: string;
  role: Role;
  kerberos?: string; // e.g. cs1210001 (absent for Google-only guests)
  email: string;
  title?: string; // e.g. "Music Secretary"
  clubId?: ID;
  hostelId?: ID;
  phone?: string;
  linkedLogins: { kerberos: boolean; google: boolean };
  mfa: MfaStatus;
  passkeys: { id: ID; label: string; addedAt: ISODate }[];
}

export type AssignmentStatus = "active" | "ended" | "upcoming";

export interface RoleAssignment {
  id: ID;
  userId: ID;
  role: Role;
  clubId?: ID;
  hostelId?: ID;
  tenureId: ID;
  start: ISODate;
  end: ISODate;
  status: AssignmentStatus;
}

// ───────────────────────── Org structure ─────────────────────────

export type TenureStatus = "upcoming" | "active" | "archive" | "completed";

export interface Tenure {
  id: ID;
  label: string; // "2026–27"
  start: ISODate;
  end: ISODate;
  status: TenureStatus;
  winnerHostelId?: ID;
  /** Final BRCA trophy totals (points100) for completed tenures. */
  finalTotals?: Record<ID, number>;
  /** Next tenure's starting allocation, copied from the previous year (KT §4). */
  draftAllocation?: { clubId: ID; seriesId: ID; name: string; weight100: number }[];
  setupAt?: ISODate;
  closedAt?: ISODate;
  closedBy?: ID;
}

export interface Hostel {
  id: ID;
  name: string;
  short: string;
  cultSecyName: string;
  cultSecyUserId?: ID;
}

export interface Club {
  id: ID;
  name: string;
  short: string;
  color: string; // hex, used for chips & calendar
  icon: string; // lucide icon name
  description: string;
}

// ───────────────────────── Competitions & scoring ─────────────────────────

export type CompStatus =
  | "draft"
  | "scheduled"
  | "live"
  | "results_pending"
  | "final"
  | "cancelled";

export type ScoringMethod = "normalised" | "positions";

export interface Competition {
  id: ID;
  tenureId: ID;
  clubId: ID;
  seriesId: ID; // links the same comp across years
  name: string;
  description: string;
  rules: string; // markdown
  eligibility: string;
  venue: string;
  startsAt: ISODate;
  endsAt: ISODate;
  status: CompStatus;
  scoringMethod: ScoringMethod;
  weight100: number; // share of the club's 100-point trophy, ×100
  prevWeight100?: number; // last tenure's weight for the same series
  onlineEntry: boolean;
  version: number;
  cancelledAt?: ISODate;
  cancelReason?: string;
  reallocationDueAt?: ISODate; // default split applies at this time
  reallocatedAt?: ISODate; // when the cancelled comp's points were split
}

export interface ResultEntry {
  hostelId: ID;
  /** Normalised: raw score ×100. */
  score100?: number;
  /** Positions: 1..4 = placed, 0 = participation. */
  position?: number;
}

export interface CompResult {
  compId: ID;
  entries: ResultEntry[]; // hostels that did not participate are absent
  version: number;
  approvedAt?: ISODate;
  approvedBy?: ID;
  correctionReason?: string;
}

export interface StandingsSnapshot {
  id: ID;
  tenureId: ID;
  at: ISODate;
  hash: string; // fake SHA-256
  reason: string;
  totals: Record<ID, number>; // hostelId -> points100
}

// ───────────────────────── Approvals ─────────────────────────

export type SubmissionStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "withdrawn"
  | "returned";

export type SubmissionKind =
  | "comp_create"
  | "comp_edit"
  | "results"
  | "allocation"
  | "reallocation"
  | "correction"
  | "budget"
  | "writeoff";

export type DecisionAction = "approve" | "reject" | "return" | "override";

export interface Decision {
  byUserId: ID;
  role: Role;
  action: DecisionAction;
  at: ISODate;
  reason?: string;
}

export interface DiffRow {
  field: string;
  before: string;
  after: string;
}

export type SubmissionData =
  | { kind: "comp_create"; comp: Competition }
  | { kind: "comp_edit"; compId: ID; changes: Partial<Competition> }
  | { kind: "results"; compId: ID; entries: ResultEntry[] }
  | { kind: "allocation"; clubId: ID; weights: Record<ID, number> }
  | { kind: "reallocation"; clubId: ID; cancelledCompId: ID; weights: Record<ID, number> }
  | { kind: "correction"; compId: ID; entries: ResultEntry[]; reason: string }
  | { kind: "budget"; clubId: ID; allocated: number }
  | { kind: "writeoff"; itemId: ID; reason: string };

export interface Submission {
  id: ID;
  kind: SubmissionKind;
  title: string;
  clubId?: ID;
  submittedBy: ID;
  createdAt: ISODate;
  submittedAt?: ISODate;
  status: SubmissionStatus;
  data: SubmissionData;
  diff: DiffRow[];
  decisions: Decision[];
  reminderSentAt?: ISODate; // 48 h reminder
  escalatedAt?: ISODate; // 96 h escalation
  overriddenByGsec?: boolean;
  /** Comp status to restore if a results submission is withdrawn, rejected or returned. */
  restoreStatus?: CompStatus;
}

// ───────────────────────── Money ─────────────────────────

export interface Budget {
  id: ID;
  clubId: ID;
  tenureId: ID;
  allocated: number;
}

export type BillStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "ready_for_release"
  | "released"
  | "rejected"
  | "returned";

export type ReleaseMode = "vendor" | "reimbursement";

export type BillStep = "leadership" | "finance_check" | "fic";

export interface BillApproval {
  step: BillStep;
  byUserId: ID;
  role: Role;
  action: "approve" | "reject" | "return";
  at: ISODate;
  note?: string;
}

export interface BillItem {
  desc: string;
  qty: number;
  unitPrice: number;
}

export interface Bill {
  id: ID;
  number: string; // BRCA/26-27/0012
  clubId: ID;
  tenureId: ID;
  title: string;
  compId?: ID;
  amount: number;
  items: BillItem[];
  invoiceName?: string;
  releaseMode: ReleaseMode;
  payee: { name: string; account: string; ifscOrUpi: string };
  status: BillStatus;
  raisedBy: ID;
  createdAt: ISODate;
  submittedAt?: ISODate;
  approvals: BillApproval[];
  comments: { byUserId: ID; at: ISODate; text: string }[];
  release?: {
    initiatedBy: ID;
    initiatedAt: ISODate;
    confirmedBy?: ID;
    confirmedAt?: ISODate;
    utr?: string;
    releasedAt?: ISODate;
  };
}

// ───────────────────────── Inventory ─────────────────────────

export type Condition = "new" | "good" | "fair" | "needs_repair" | "unusable";

export type HolderType = "store" | "hostel" | "club" | "person";

export interface Holder {
  type: HolderType;
  id?: ID; // hostel / club / user id; absent for store
}

export type ItemStatus = "available" | "on_loan" | "missing" | "written_off";

export interface ItemEvent {
  id: ID;
  at: ISODate;
  byUserId: ID;
  type: "created" | "moved" | "condition" | "borrowed" | "returned" | "stock_check" | "write_off";
  note: string;
}

export interface InventoryItem {
  id: ID;
  name: string;
  category: string;
  tagId: string; // QR tag
  holder: Holder;
  place: string;
  condition: Condition;
  value: number;
  status: ItemStatus;
  acquiredAt: ISODate;
  history: ItemEvent[];
}

export type BorrowStatus = "requested" | "approved" | "handed_over" | "returned" | "rejected";

export interface BorrowRequest {
  id: ID;
  itemId: ID;
  requesterId: ID;
  borrower: Holder;
  lender: Holder;
  purpose: string;
  status: BorrowStatus;
  requestedAt: ISODate;
  dueAt: ISODate;
  approvedBy?: ID;
  handedOverAt?: ISODate;
  handoverCondition?: Condition;
  returnedAt?: ISODate;
  returnCondition?: Condition;
  returnNote?: string;
  /** Where the item lived before it was handed over; restored on return. */
  prevPlace?: string;
  rejectReason?: string;
}

export interface StockCheck {
  id: ID;
  label: string;
  startedAt: ISODate;
  startedBy: ID;
  status: "in_progress" | "completed";
  marks: Record<ID, "present" | "missing" | "mismatch">;
}

// ───────────────────────── Paid classes ─────────────────────────

export interface PaidClass {
  id: ID;
  title: string;
  clubId?: ID;
  instructor: string;
  instructorBio: string;
  schedule: string; // "Sat & Sun, 10:00–12:00"
  startDate: ISODate;
  sessions: number;
  fee: number;
  seats: number;
  venue: string;
  description: string;
  openToGuests: boolean;
}

export type PaymentStatus = "captured" | "refunded";

export interface Payment {
  id: ID; // internal receipt id
  razorpayId: string; // pay_XXXX
  classId: ID;
  userId?: ID;
  payerName: string;
  payerEmail: string;
  amount: number;
  method: "upi" | "card";
  status: PaymentStatus;
  at: ISODate;
}

export interface Enrolment {
  id: ID;
  classId: ID;
  userId?: ID;
  name: string;
  email: string;
  paymentId: ID;
  at: ISODate;
}

// ───────────────────────── Collaboration ─────────────────────────

export interface Note {
  id: ID;
  title: string;
  body: string; // markdown
  authorId: ID;
  createdAt: ISODate;
  updatedAt: ISODate;
  tags: string[];
  pinned: boolean;
  share: { userIds: ID[]; clubIds: ID[]; roles: Role[] }; // empty = private
}

export interface Room {
  id: ID;
  title: string;
  createdBy: ID;
  createdAt: ISODate;
  memberIds: ID[];
  status: "open" | "closed";
  resolution?: string;
  closedBy?: ID;
  closedAt?: ISODate;
}

export interface RoomMessage {
  id: ID;
  roomId: ID;
  authorId: ID; // "system" for events
  at: ISODate;
  text: string;
}

export type NotificationKind = "action" | "my_items" | "affects_me" | "rooms" | "security";

export interface Notification {
  id: ID;
  userId: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  at: ISODate;
  read: boolean;
  href?: string;
}

export type Channel = "inbox" | "email" | "push";
export type NotificationPrefs = Record<NotificationKind, Record<Channel, boolean>>;

export interface Announcement {
  id: ID;
  title: string;
  body: string;
  at: ISODate;
  authorId: ID;
  clubId?: ID;
  pinned?: boolean;
}

// ───────────────────────── Audit ─────────────────────────

export interface AuditEntry {
  id: ID;
  at: ISODate;
  actorId: ID;
  role: Role;
  action: string; // e.g. "bill.approve"
  resourceType: string;
  resourceId: ID;
  summary: string;
  before?: string;
  after?: string;
  blockNo: number;
}

export interface LogBlock {
  no: number;
  sealedAt?: ISODate; // undefined = open block
  entryCount: number;
  merkleRoot: string;
  prevHash: string;
  hash: string;
  anchoredAt?: ISODate; // OpenTimestamps → Bitcoin
}

// ───────────────────────── Config ─────────────────────────

export interface Config {
  billTiers: { tier1Max: number; tier2Max: number };
  reallocationDays: number;
  shareTable: { first: number; second: number; third: number; fourth: number; participation: number };
  escalation: { remindHours: number; escalateHours: number };
}
