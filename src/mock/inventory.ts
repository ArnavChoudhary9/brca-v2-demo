import type { BorrowRequest, Condition, Holder, InventoryItem, ItemEvent, StockCheck } from "@/types";
import { ist } from "@/lib/clock";

type Row = [
  id: string,
  name: string,
  category: string,
  holder: Holder,
  place: string,
  condition: Condition,
  value: number,
  acquired: string,
];

const store: Holder = { type: "store" };
const club = (id: string): Holder => ({ type: "club", id });
const hostel = (id: string): Holder => ({ type: "hostel", id });

const rows: Row[] = [
  ["inv-yamaha-kb", "Yamaha PSR-E473 keyboard", "Instruments", club("music"), "SAC Room 204, Shelf B", "good", 24000, "2024-08-10"],
  ["inv-roland-drums", "Roland TD-07 electronic drum kit", "Instruments", club("music"), "SAC Music Room", "good", 68000, "2023-09-02"],
  ["inv-fender-strat", "Fender Stratocaster electric guitar", "Instruments", club("music"), "SAC Music Room, Rack 1", "fair", 52000, "2021-07-21"],
  ["inv-yamaha-acoustic", "Yamaha F310 acoustic guitar", "Instruments", club("music"), "SAC Music Room, Rack 1", "good", 9500, "2023-08-15"],
  ["inv-cajon", "Cajon (Meinl)", "Instruments", club("music"), "SAC Music Room", "new", 8500, "2026-08-01"],
  ["inv-dhol", "Punjabi dhol", "Instruments", club("music"), "On loan: Kumaon", "fair", 6000, "2022-01-11"],
  ["inv-tabla", "Tabla set", "Instruments", club("music"), "SAC Music Room, Shelf C", "good", 7500, "2022-03-03"],
  ["inv-harmonium", "Harmonium (3.5 octave)", "Instruments", store, "BRCA Store, Bay 2", "needs_repair", 14000, "2019-10-10"],
  ["inv-bass-amp", "Fender Rumble 40 bass amp", "Audio", club("music"), "SAC Music Room", "good", 21000, "2023-01-19"],
  ["inv-jbl-eon", "JBL EON712 PA speaker (pair)", "Audio", store, "BRCA Store, Bay 1", "good", 98000, "2024-02-02"],
  ["inv-yamaha-mixer", "Yamaha MG12XU mixer", "Audio", store, "BRCA Store, Bay 1", "good", 32000, "2023-07-07"],
  ["inv-shure-sm58", "Shure SM58 microphones (×6)", "Audio", store, "BRCA Store, Bay 1, Box 3", "fair", 54000, "2021-08-30"],
  ["inv-wireless-mic", "Sennheiser wireless mic set", "Audio", club("dramatics"), "SAC Room 101 cupboard", "good", 36000, "2024-09-12"],
  ["inv-bt-speaker", "JBL PartyBox 110", "Audio", hostel("girnar"), "Girnar Common Room", "good", 27000, "2025-08-20"],
  ["inv-canon-r6", "Canon EOS R6 body", "Cameras", club("pfc"), "On loan: Girnar", "good", 165000, "2024-01-15"],
  ["inv-sony-a7", "Sony A7 III body", "Cameras", club("pfc"), "PFC Room, Locker 2", "good", 140000, "2023-02-14"],
  ["inv-lens-2470", "Canon RF 24–70mm f/2.8 lens", "Cameras", club("pfc"), "PFC Room, Locker 2", "new", 180000, "2026-07-30"],
  ["inv-tripod", "Manfrotto tripod", "Cameras", club("pfc"), "PFC Room, Rack", "fair", 12000, "2021-09-09"],
  ["inv-gimbal", "DJI RS 3 gimbal", "Cameras", club("pfc"), "PFC Room, Locker 1", "good", 42000, "2024-03-03"],
  ["inv-led-panel", "Godox LED panel lights (×2)", "Lighting", club("pfc"), "PFC Room, Rack", "good", 18000, "2023-11-11"],
  ["inv-par-cans", "LED PAR cans (×8)", "Lighting", store, "BRCA Store, Bay 3", "fair", 24000, "2022-02-22"],
  ["inv-spotlight", "Follow spotlight", "Lighting", club("dramatics"), "Dogra Hall backstage", "needs_repair", 30000, "2018-12-01"],
  ["inv-easels", "Wooden easel set (×10)", "Art supplies", club("finearts"), "On loan: Dramatics Club", "good", 15000, "2023-08-08"],
  ["inv-drawing-boards", "Drawing boards (×20)", "Art supplies", club("finearts"), "SAC Room 204, Shelf A", "fair", 8000, "2020-08-17"],
  ["inv-pottery-wheel", "Electric pottery wheel", "Art supplies", club("finearts"), "Design Studio", "good", 26000, "2024-10-05"],
  ["inv-projector", "Epson EB-X51 projector", "AV", store, "BRCA Store, Bay 2", "good", 45000, "2023-06-12"],
  ["inv-screen", "Projection screen 10 ft", "AV", store, "BRCA Store, Bay 2", "fair", 9000, "2020-01-25"],
  ["inv-buzzer", "Wireless quiz buzzer system", "AV", club("quizzing"), "Quiz Club cupboard, LHC 108", "new", 27500, "2026-09-15"],
  ["inv-costume-kurta", "Bhangra costumes (×12)", "Costumes", club("dance"), "SAC Room 105, Trunk 1", "good", 18000, "2024-02-10"],
  ["inv-costume-western", "Western dance costumes (×16)", "Costumes", club("dance"), "SAC Room 105, Trunk 2", "fair", 22000, "2023-03-03"],
  ["inv-costume-period", "Period drama costumes (×20)", "Costumes", club("dramatics"), "SAC Room 101, Trunk A", "fair", 30000, "2021-02-15"],
  ["inv-ghungroo", "Ghungroo pairs (×10)", "Costumes", club("dance"), "SAC Room 105, Box 4", "good", 5000, "2022-09-09"],
  ["inv-throne", "Wooden throne (prop)", "Props", club("dramatics"), "Dogra Hall backstage", "good", 7000, "2022-10-10"],
  ["inv-prop-swords", "Prop swords (×8)", "Props", club("dramatics"), "SAC Room 101, Trunk B", "fair", 3200, "2021-10-10"],
  ["inv-fog", "Fog machine", "Props", store, "BRCA Store, Bay 3", "unusable", 12000, "2017-09-09"],
  ["inv-mirror-ball", "Mirror ball with motor", "Props", hostel("kumaon"), "Kumaon Common Room", "good", 4500, "2024-04-04"],
  ["inv-podium", "Debate podium", "Furniture", club("debating"), "LHC Block 3 store", "good", 11000, "2022-08-01"],
  ["inv-timer", "Digital debate timer display", "AV", club("debating"), "LHC Block 3 store", "good", 6500, "2025-01-20"],
  ["inv-chairs", "Folding chairs (×40)", "Furniture", store, "BRCA Store, Bay 4", "good", 28000, "2023-07-01"],
  ["inv-banner-stand", "Roll-up banner stands (×4)", "Furniture", store, "BRCA Store, Bay 4", "good", 8000, "2025-07-15"],
  ["inv-keyboard-stand", "Keyboard stand (X-type)", "Instruments", club("music"), "SAC Room 204, Shelf B", "good", 1800, "2024-08-10"],
  ["inv-trophy-cabinet", "BRCA Trophy (rolling)", "Trophies", store, "BRCA Office display", "good", 60000, "2010-03-01"],
];

let evtId = 0;
const ev = (at: string, byUserId: string, type: ItemEvent["type"], note: string): ItemEvent => ({
  id: `ev-${++evtId}`,
  at,
  byUserId,
  type,
  note,
});

const STOCK_CHECK_NOTE = "Monsoon 2026 stock check: present";

export const inventory: InventoryItem[] = rows.map(([id, name, category, holder, place, condition, value, acquired], i) => {
  const history: ItemEvent[] = [
    ev(ist(acquired, "12:00"), "u-admin-b", "created", `Added to register (${holder.type === "store" ? "BRCA Store" : "assigned"})`),
  ];
  if (i % 3 === 0) history.push(ev(ist("2026-08-05", "15:00"), "u-admin-b", "stock_check", STOCK_CHECK_NOTE));
  const status: InventoryItem["status"] = place.startsWith("On loan") ? "on_loan" : "available";
  return {
    id,
    name,
    category,
    tagId: `BRCA-${String(1001 + i)}`,
    holder,
    place,
    condition,
    value,
    status,
    acquiredAt: ist(acquired, "12:00"),
    history,
  };
});

// Extra history on the showcase item.
inventory
  .find((x) => x.id === "inv-yamaha-kb")!
  .history.push(
    ev(ist("2025-11-02", "18:00"), "u-music", "borrowed", "Lent to Kumaon for hostel night (condition: Good)"),
    ev(ist("2025-11-05", "11:00"), "u-music", "returned", "Returned by Kumaon (condition: Good)"),
  );

export const borrowRequests: BorrowRequest[] = [
  {
    id: "br-canon",
    itemId: "inv-canon-r6",
    prevPlace: "PFC Room, Locker 1",
    requesterId: "u-hostel-girnar",
    borrower: hostel("girnar"),
    lender: club("pfc"),
    purpose: "Hostel photo exhibition",
    status: "handed_over",
    requestedAt: ist("2026-12-02", "10:00"),
    dueAt: ist("2026-12-10", "18:00"),
    approvedBy: "u-pfc",
    handedOverAt: ist("2026-12-03", "17:00"),
    handoverCondition: "good",
  },
  {
    id: "br-dhol",
    itemId: "inv-dhol",
    prevPlace: "SAC Music Room, Shelf C",
    requesterId: "u-hostel-kumaon",
    borrower: hostel("kumaon"),
    lender: club("music"),
    purpose: "Lohri practice",
    status: "handed_over",
    requestedAt: ist("2026-11-24", "12:00"),
    dueAt: ist("2026-12-02", "18:00"), // overdue
    approvedBy: "u-music",
    handedOverAt: ist("2026-11-25", "16:00"),
    handoverCondition: "fair",
  },
  {
    id: "br-easels",
    itemId: "inv-easels",
    prevPlace: "SAC Room 204, Shelf A",
    requesterId: "u-dramatics",
    borrower: club("dramatics"),
    lender: club("finearts"),
    purpose: "Set painting for Stage Play",
    status: "handed_over",
    requestedAt: ist("2026-12-01", "14:00"),
    dueAt: ist("2026-12-15", "18:00"),
    approvedBy: "u-finearts",
    handedOverAt: ist("2026-12-02", "12:00"),
    handoverCondition: "good",
  },
  {
    id: "br-jbl",
    itemId: "inv-jbl-eon",
    requesterId: "u-hostel-kumaon",
    borrower: hostel("kumaon"),
    lender: store,
    purpose: "Kumaon hostel day, 19 Dec",
    status: "requested",
    requestedAt: ist("2026-12-06", "20:00"),
    dueAt: ist("2026-12-20", "12:00"),
  },
];

for (const b of borrowRequests.filter((x) => x.status === "handed_over")) {
  inventory.find((x) => x.id === b.itemId)!.history.push(
    ev(b.handedOverAt!, b.approvedBy!, "borrowed", `Handed over for "${b.purpose}" (condition: ${b.handoverCondition})`),
  );
}

export const stockChecks: StockCheck[] = [
  {
    id: "sc-monsoon-26",
    label: "Monsoon 2026",
    startedAt: ist("2026-08-03", "10:00"),
    startedBy: "u-admin-b",
    status: "completed",
    marks: Object.fromEntries(inventory.map((x) => [x.id, "present" as const])),
  },
];
