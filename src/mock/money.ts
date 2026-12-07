import type { Bill, BillApproval, BillItem, BillStatus, Budget, ReleaseMode } from "@/types";
import { ist } from "@/lib/clock";
import { fakeUtr } from "@/lib/hash";

export const budgets: Budget[] = [
  { id: "bud-music", clubId: "music", tenureId: "t2627", allocated: 150000 },
  { id: "bud-dance", clubId: "dance", tenureId: "t2627", allocated: 120000 },
  { id: "bud-dramatics", clubId: "dramatics", tenureId: "t2627", allocated: 100000 },
  { id: "bud-finearts", clubId: "finearts", tenureId: "t2627", allocated: 60000 },
  { id: "bud-literary", clubId: "literary", tenureId: "t2627", allocated: 40000 },
  { id: "bud-debating", clubId: "debating", tenureId: "t2627", allocated: 45000 },
  { id: "bud-quizzing", clubId: "quizzing", tenureId: "t2627", allocated: 50000 },
  { id: "bud-pfc", clubId: "pfc", tenureId: "t2627", allocated: 90000 },
];

interface Seed {
  id: string;
  no: number;
  clubId: string;
  title: string;
  compId?: string;
  items: BillItem[];
  mode: ReleaseMode;
  payee: Bill["payee"];
  status: BillStatus;
  raisedBy: string;
  created: string; // IST date
  approvals?: BillApproval[];
  release?: Bill["release"];
  comments?: Bill["comments"];
}

const A = (step: BillApproval["step"], byUserId: string, role: BillApproval["role"], at: string, action: BillApproval["action"] = "approve", note?: string): BillApproval => ({
  step,
  byUserId,
  role,
  action,
  at,
  note,
});

const released = (seed: string, init: string, conf: string): Bill["release"] => ({
  initiatedBy: "u-fin-a",
  initiatedAt: init,
  confirmedBy: "u-fin-b",
  confirmedAt: conf,
  utr: fakeUtr(seed),
  releasedAt: conf,
});

const seeds: Seed[] = [
  {
    id: "bill-01", no: 1, clubId: "music", title: "Sound system rental: Solo Vocals", compId: "c-solo-vocals",
    items: [{ desc: "Line array + mixer (1 day)", qty: 1, unitPrice: 18000 }, { desc: "Wireless mics", qty: 4, unitPrice: 1000 }],
    mode: "vendor", payee: { name: "Delhi Sound & Light Co.", account: "50200012345678", ifscOrUpi: "HDFC0001234" },
    status: "released", raisedBy: "u-music", created: "2026-09-05",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-09-06", "11:00")), A("finance_check", "u-fin-b", "finance", ist("2026-09-06", "15:30"))],
    release: released("bill-01", ist("2026-09-14", "11:00"), ist("2026-09-14", "12:10")),
  },
  {
    id: "bill-02", no: 2, clubId: "music", title: "Guitar strings & cables", items: [{ desc: "Guitar strings (sets)", qty: 6, unitPrice: 300 }, { desc: "Instrument cables", qty: 2, unitPrice: 500 }],
    mode: "reimbursement", payee: { name: "Arjun Malhotra", account: "arjun.m@okhdfc", ifscOrUpi: "UPI" },
    status: "released", raisedBy: "u-music", created: "2026-08-20",
    approvals: [A("leadership", "u-dgsec", "dgsec", ist("2026-08-21", "10:00"))],
    release: released("bill-02", ist("2026-08-22", "11:00"), ist("2026-08-22", "11:40")),
  },
  {
    id: "bill-03", no: 3, clubId: "dance", title: "Costume tailoring: Choreo Night", compId: "c-choreo",
    items: [{ desc: "Costume sets", qty: 14, unitPrice: 750 }, { desc: "Alterations", qty: 1, unitPrice: 4000 }],
    mode: "vendor", payee: { name: "Shree Tailors, Ber Sarai", account: "3412987650", ifscOrUpi: "SBIN0004567" },
    status: "ready_for_release", raisedBy: "u-dance", created: "2026-11-28",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-11-29", "12:00")), A("finance_check", "u-fin-a", "finance", ist("2026-11-30", "16:00"))],
  },
  {
    id: "bill-04", no: 4, clubId: "dance", title: "Choreographer fee: Choreo Night", compId: "c-choreo",
    items: [{ desc: "Guest choreographer (10 sessions)", qty: 10, unitPrice: 3000 }],
    mode: "vendor", payee: { name: "Rhythm Studio LLP", account: "918020045671234", ifscOrUpi: "UTIB0000123" },
    status: "approved", raisedBy: "u-dance-2", created: "2026-12-01",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-12-02", "10:00")), A("finance_check", "u-fin-b", "finance", ist("2026-12-03", "14:00"))],
    comments: [{ byUserId: "u-fin-b", at: ist("2026-12-03", "14:01"), text: "GST invoice verified. Over ₹25,000, so this needs FIC sign-off." }],
  },
  {
    id: "bill-05", no: 5, clubId: "dramatics", title: "Props & set: Stage Play", compId: "c-stage-play",
    items: [{ desc: "Plywood flats", qty: 6, unitPrice: 900 }, { desc: "Paint & hardware", qty: 1, unitPrice: 2800 }],
    mode: "vendor", payee: { name: "Kalkaji Timber Mart", account: "0012345098761", ifscOrUpi: "PUNB0012300" },
    status: "submitted", raisedBy: "u-dramatics", created: "2026-12-06",
  },
  {
    id: "bill-06", no: 6, clubId: "dramatics", title: "Travel for Nukkad rehearsals", compId: "c-nukkad",
    items: [{ desc: "Auto fares", qty: 1, unitPrice: 1450 }],
    mode: "reimbursement", payee: { name: "Aman Chawla", account: "aman.chawla@okicici", ifscOrUpi: "UPI" },
    status: "released", raisedBy: "u-dramatics", created: "2026-09-28",
    approvals: [A("leadership", "u-dgsec", "dgsec", ist("2026-09-29", "09:30"))],
    release: released("bill-06", ist("2026-09-30", "11:00"), ist("2026-09-30", "11:20")),
  },
  {
    id: "bill-07", no: 7, clubId: "finearts", title: "Art supplies: Live Sketching", compId: "c-live-sketch",
    items: [{ desc: "Cartridge sheets (packs)", qty: 15, unitPrice: 250 }, { desc: "Charcoal & pencils", qty: 1, unitPrice: 3000 }],
    mode: "vendor", payee: { name: "Camlin Art Store, Hauz Khas", account: "60123456789", ifscOrUpi: "ICIC0006012" },
    status: "released", raisedBy: "u-finearts", created: "2026-08-22",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-08-23", "10:00")), A("finance_check", "u-fin-a", "finance", ist("2026-08-24", "12:00"))],
    release: released("bill-07", ist("2026-08-25", "11:00"), ist("2026-08-25", "15:00")),
  },
  {
    id: "bill-08", no: 8, clubId: "finearts", title: "Rangoli colours", compId: "c-rangoli",
    items: [{ desc: "Rangoli colour (kg)", qty: 14, unitPrice: 150 }],
    mode: "reimbursement", payee: { name: "Tanvi Deshpande", account: "tanvi.d@okaxis", ifscOrUpi: "UPI" },
    status: "submitted", raisedBy: "u-finearts", created: "2026-12-05",
  },
  {
    id: "bill-09", no: 9, clubId: "literary", title: "Judges' honorarium: Creative Writing", compId: "c-creative-writing",
    items: [{ desc: "Honorarium", qty: 3, unitPrice: 1500 }],
    mode: "vendor", payee: { name: "Multiple judges", account: "—", ifscOrUpi: "—" },
    status: "rejected", raisedBy: "u-literary", created: "2026-11-03",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-11-04", "18:00"), "reject", "Pay each judge separately with their own bank details; one bill per payee.")],
  },
  {
    id: "bill-10", no: 10, clubId: "debating", title: "Trophies & certificates: PD", compId: "c-pd",
    items: [{ desc: "Trophies", qty: 3, unitPrice: 900 }, { desc: "Certificates (print)", qty: 60, unitPrice: 20 }],
    mode: "vendor", payee: { name: "Trophy House, Sarojini Nagar", account: "1234500987", ifscOrUpi: "BARB0SARNAG" },
    status: "returned", raisedBy: "u-debating", created: "2026-10-27",
    approvals: [A("leadership", "u-dgsec", "dgsec", ist("2026-10-28", "12:00"), "return", "Invoice date is before the purchase order. Please attach the corrected invoice.")],
  },
  {
    id: "bill-11", no: 11, clubId: "quizzing", title: "Quiz buzzer system", items: [{ desc: "14-team wireless buzzer set", qty: 1, unitPrice: 27500 }],
    mode: "vendor", payee: { name: "QuizTech Instruments", account: "777705012345", ifscOrUpi: "KKBK0000177" },
    status: "released", raisedBy: "u-quizzing", created: "2026-09-10",
    approvals: [
      A("leadership", "u-gsec", "gsec", ist("2026-09-11", "10:00")),
      A("finance_check", "u-fin-a", "finance", ist("2026-09-12", "11:00")),
      A("fic", "u-fic", "fic", ist("2026-09-14", "16:30")),
    ],
    release: released("bill-11", ist("2026-09-15", "10:30"), ist("2026-09-15", "12:00")),
  },
  {
    id: "bill-12", no: 12, clubId: "pfc", title: "Lens rental: Short Film", compId: "c-short-film",
    items: [{ desc: "Cine lens kit (4 days)", qty: 4, unitPrice: 3000 }],
    mode: "vendor", payee: { name: "Lensbaazi Rentals", account: "40110098765", ifscOrUpi: "YESB0000401" },
    status: "ready_for_release", raisedBy: "u-pfc", created: "2026-11-30",
    approvals: [A("leadership", "u-dgsec", "dgsec", ist("2026-12-01", "10:00")), A("finance_check", "u-fin-b", "finance", ist("2026-12-02", "11:00"))],
    release: { initiatedBy: "u-fin-a", initiatedAt: ist("2026-12-07", "16:00") },
  },
  {
    id: "bill-13", no: 13, clubId: "pfc", title: "Projector for film screening", items: [{ desc: "Projector hire (1 evening)", qty: 1, unitPrice: 5000 }],
    mode: "reimbursement", payee: { name: "Devansh Kulkarni", account: "devansh.k@oksbi", ifscOrUpi: "UPI" },
    status: "ready_for_release", raisedBy: "u-pfc", created: "2026-12-02",
    approvals: [A("leadership", "u-gsec", "gsec", ist("2026-12-03", "18:00"))],
  },
  {
    id: "bill-14", no: 14, clubId: "music", title: "Stage & lights: Battle of Bands", compId: "c-band-battle",
    items: [{ desc: "Stage (40×24 ft)", qty: 1, unitPrice: 30000 }, { desc: "Lighting rig", qty: 1, unitPrice: 15000 }],
    mode: "vendor", payee: { name: "Delhi Sound & Light Co.", account: "50200012345678", ifscOrUpi: "HDFC0001234" },
    status: "draft", raisedBy: "u-music", created: "2026-12-06",
  },
  {
    id: "bill-15", no: 15, clubId: "literary", title: "Printing: Poetry Slam posters", compId: "c-poetry-slam",
    items: [{ desc: "A3 posters", qty: 30, unitPrice: 60 }],
    mode: "reimbursement", payee: { name: "Nikhil Menon", account: "nikhil.menon@okhdfc", ifscOrUpi: "UPI" },
    status: "draft", raisedBy: "u-literary", created: "2026-12-07",
  },
];

export const bills: Bill[] = seeds.map((s) => ({
  id: s.id,
  number: `BRCA/26-27/${String(s.no).padStart(4, "0")}`,
  clubId: s.clubId,
  tenureId: "t2627",
  title: s.title,
  compId: s.compId,
  amount: s.items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0),
  items: s.items,
  invoiceName: s.mode === "vendor" ? `invoice-${s.id}.pdf` : `receipt-${s.id}.jpg`,
  releaseMode: s.mode,
  payee: s.payee,
  status: s.status,
  raisedBy: s.raisedBy,
  createdAt: ist(s.created, "12:00"),
  submittedAt: s.status === "draft" ? undefined : ist(s.created, "12:30"),
  approvals: s.approvals ?? [],
  comments: s.comments ?? [],
  release: s.release,
}));
