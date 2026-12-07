import type { CompResult, Competition, CompStatus, ResultEntry, ScoringMethod } from "@/types";
import { ist } from "@/lib/clock";
import { HOSTEL_IDS } from "./hostels";

// Demo "now" is Mon 7 Dec 2026, 18:00 IST.
// 6 finals, 4 live/scheduled this week, 1 results pending, 1 cancelled (reallocation pending),
// the rest scheduled Dec 2026 – Mar 2027. Weights sum to exactly 100 per club.

interface Seed {
  id: string;
  clubId: string;
  name: string;
  status: CompStatus;
  method: ScoringMethod;
  weight: number; // points
  prev?: number; // last year's weight
  date: string; // IST date
  time: string; // IST start
  hours?: number;
  venue: string;
  online?: boolean;
  desc: string;
}

const DEFAULT_RULES = (name: string, method: ScoringMethod) => `### ${name}: rules

1. Each hostel may send **one** entry unless stated otherwise.
2. Participants must be registered students of IIT Delhi and residents of the hostel they represent.
3. Report to the venue **30 minutes** before the start time. Late entries are not allowed.
4. The judges' decision is final. Any objection must reach the club secretary within 2 hours.
5. Scoring: ${method === "normalised" ? "each hostel's score is normalised against the top score and multiplied by the event weight." : "points are awarded by position (1st 100%, 2nd 70%, 3rd 50%, 4th 30%, participation 10% of the weight)."}
`;

const seeds: Seed[] = [
  // Music: 25 + 20 + 35 + 20 = 100
  { id: "c-solo-vocals", clubId: "music", name: "Solo Vocals", status: "final", method: "normalised", weight: 25, prev: 25, date: "2026-09-12", time: "18:00", venue: "LHC Auditorium", desc: "Indian and western solo singing, one song per entrant, max 5 minutes." },
  { id: "c-instrumental", clubId: "music", name: "Instrumental Solo", status: "live", method: "positions", weight: 20, prev: 20, date: "2026-12-07", time: "17:00", hours: 4, venue: "Dogra Hall", desc: "Any instrument, any genre. Backing tracks not allowed." },
  { id: "c-band-battle", clubId: "music", name: "Battle of Bands", status: "scheduled", method: "positions", weight: 35, prev: 40, date: "2027-02-14", time: "17:30", hours: 5, venue: "OAT", online: true, desc: "Hostel bands, 15-minute sets, original compositions earn a bonus." },
  { id: "c-acapella", clubId: "music", name: "Western A Cappella", status: "scheduled", method: "normalised", weight: 20, prev: 15, date: "2027-01-24", time: "18:00", venue: "Seminar Hall", desc: "Groups of 4–10, no instruments, one medley." },

  // Dance: 40 + 25 + 20 + 15 = 100
  { id: "c-choreo", clubId: "dance", name: "Choreo Night", status: "scheduled", method: "positions", weight: 40, prev: 40, date: "2027-03-07", time: "18:30", hours: 4, venue: "OAT", online: true, desc: "Group choreography, 12–20 dancers, 8-minute slots." },
  { id: "c-solo-dance", clubId: "dance", name: "Solo Dance", status: "final", method: "normalised", weight: 25, prev: 25, date: "2026-10-10", time: "18:00", venue: "LHC Auditorium", desc: "Any dance form, 3–4 minutes." },
  { id: "c-street-dance", clubId: "dance", name: "Street Dance Face-off", status: "scheduled", method: "positions", weight: 20, prev: 20, date: "2026-12-10", time: "19:00", venue: "SAC Lawns", desc: "Hip-hop and freestyle battles, crews of 3–6." },
  { id: "c-duet", clubId: "dance", name: "Duet Dance", status: "scheduled", method: "normalised", weight: 15, prev: 15, date: "2027-01-31", time: "17:00", venue: "Dogra Hall", desc: "Pairs, any style, 4 minutes." },

  // Dramatics: 40 + 30 + 15 (cancelled) + 15 = 100
  { id: "c-stage-play", clubId: "dramatics", name: "Stage Play", status: "scheduled", method: "normalised", weight: 40, prev: 40, date: "2027-02-21", time: "18:00", hours: 4, venue: "Dogra Hall", desc: "Full-length productions, 30–40 minutes." },
  { id: "c-nukkad", clubId: "dramatics", name: "Nukkad Natak", status: "final", method: "positions", weight: 30, prev: 30, date: "2026-09-26", time: "16:00", venue: "Library Lawns", desc: "Street play on a social theme, 20 minutes." },
  { id: "c-mime", clubId: "dramatics", name: "Mime", status: "cancelled", method: "positions", weight: 15, prev: 15, date: "2026-12-05", time: "17:00", venue: "SAC Room 101", desc: "Silent acting, groups of 4–8." },
  { id: "c-monoact", clubId: "dramatics", name: "Monoact", status: "scheduled", method: "normalised", weight: 15, prev: 15, date: "2027-01-17", time: "18:00", venue: "Seminar Hall", desc: "Solo performance, 5–7 minutes." },

  // Fine Arts: 25 + 15 + 30 + 15 + 15 = 100
  { id: "c-live-sketch", clubId: "finearts", name: "Live Sketching", status: "final", method: "normalised", weight: 25, prev: 30, date: "2026-08-29", time: "10:00", hours: 3, venue: "SAC Room 204", desc: "Sketch the live subject in 2 hours. Pencils and charcoal only." },
  { id: "c-rangoli", clubId: "finearts", name: "Rangoli", status: "results_pending", method: "positions", weight: 15, prev: 15, date: "2026-12-04", time: "15:00", venue: "SAC Foyer", desc: "Teams of 3, theme announced on the spot." },
  { id: "c-canvas", clubId: "finearts", name: "Canvas Painting", status: "scheduled", method: "normalised", weight: 30, prev: 30, date: "2027-02-07", time: "10:00", hours: 4, venue: "SAC Room 204", desc: "Acrylic or oil on canvas, 3 hours." },
  { id: "c-clay", clubId: "finearts", name: "Clay Modelling", status: "scheduled", method: "positions", weight: 15, prev: 25, date: "2027-03-14", time: "10:00", venue: "Design Studio", desc: "Teams of 2, clay provided." },
  { id: "c-poster", clubId: "finearts", name: "Poster Making", status: "scheduled", method: "normalised", weight: 15, date: "2027-01-10", time: "14:00", venue: "SAC Room 204", desc: "Digital or hand-made poster on a given theme." },

  // Literary: 35 + 30 + 35 = 100
  { id: "c-creative-writing", clubId: "literary", name: "Creative Writing", status: "final", method: "normalised", weight: 35, prev: 35, date: "2026-11-01", time: "14:00", hours: 3, venue: "LHC 108", desc: "Prompt-based prose, 2 hours." },
  { id: "c-poetry-slam", clubId: "literary", name: "Poetry Slam", status: "scheduled", method: "positions", weight: 30, prev: 30, date: "2026-12-09", time: "18:00", venue: "SAC Amphitheatre", desc: "Original poetry, English or Hindi, 4 minutes." },
  { id: "c-spell-bee", clubId: "literary", name: "Spell Bee", status: "scheduled", method: "normalised", weight: 35, prev: 35, date: "2027-02-28", time: "15:00", venue: "LHC 108", desc: "Written prelims and stage finals, teams of 2." },

  // Debating: 50 + 20 + 30 = 100
  { id: "c-pd", clubId: "debating", name: "Parliamentary Debate", status: "final", method: "positions", weight: 50, prev: 50, date: "2026-10-24", time: "10:00", hours: 8, venue: "LHC Block 3", desc: "Asian parliamentary format, teams of 3." },
  { id: "c-jam", clubId: "debating", name: "Just A Minute", status: "scheduled", method: "positions", weight: 20, prev: 20, date: "2027-01-20", time: "18:00", venue: "Seminar Hall", desc: "Speak for a minute without hesitation, repetition or deviation." },
  { id: "c-extempore", clubId: "debating", name: "Extempore", status: "scheduled", method: "normalised", weight: 30, prev: 30, date: "2027-03-21", time: "16:00", venue: "LHC 114", desc: "Topic given 2 minutes before speaking." },

  // Quizzing: 40 + 30 + 30 = 100
  { id: "c-general-quiz", clubId: "quizzing", name: "General Quiz", status: "scheduled", method: "normalised", weight: 40, prev: 40, date: "2026-12-12", time: "15:00", venue: "LHC Auditorium", online: true, desc: "Open-format general quiz, teams of 3." },
  { id: "c-sbt-quiz", clubId: "quizzing", name: "Sci-Biz-Tech Quiz", status: "scheduled", method: "normalised", weight: 30, prev: 30, date: "2027-01-31", time: "15:00", venue: "LHC 108", desc: "Science, business and technology." },
  { id: "c-mela-quiz", clubId: "quizzing", name: "MELA Quiz", status: "scheduled", method: "positions", weight: 30, prev: 30, date: "2027-03-01", time: "15:00", venue: "LHC 108", desc: "Music, entertainment, literature and arts." },

  // PFC: 45 + 25 + 30 = 100
  { id: "c-short-film", clubId: "pfc", name: "Short Film", status: "scheduled", method: "positions", weight: 45, prev: 45, date: "2027-03-14", time: "18:00", hours: 4, venue: "LHC Auditorium", online: true, desc: "Films up to 12 minutes, shot on campus." },
  { id: "c-photo-walk", clubId: "pfc", name: "Photo Walk", status: "scheduled", method: "normalised", weight: 25, prev: 25, date: "2027-01-03", time: "07:00", venue: "Main Gate", desc: "Morning walk, submit 5 photos by noon." },
  { id: "c-photo-story", clubId: "pfc", name: "Photo Story", status: "scheduled", method: "normalised", weight: 30, prev: 30, date: "2027-02-07", time: "12:00", venue: "Online submission", desc: "A story in 6–10 frames." },
];

export const competitions: Competition[] = seeds.map((s) => {
  const startsAt = ist(s.date, s.time);
  const endsAt = new Date(Date.parse(startsAt) + (s.hours ?? 3) * 3_600_000).toISOString();
  const comp: Competition = {
    id: s.id,
    tenureId: "t2627",
    clubId: s.clubId,
    seriesId: `series-${s.id.slice(2)}`,
    name: s.name,
    description: s.desc,
    rules: DEFAULT_RULES(s.name, s.method),
    eligibility: "Open to all hostel residents. One entry per hostel.",
    venue: s.venue,
    startsAt,
    endsAt,
    status: s.status,
    scoringMethod: s.method,
    weight100: s.weight * 100,
    prevWeight100: s.prev !== undefined ? s.prev * 100 : undefined,
    onlineEntry: !!s.online,
    version: 1,
  };
  if (s.status === "cancelled") {
    comp.cancelledAt = ist("2026-12-03", "11:00");
    comp.cancelReason = "Venue unavailable: SAC Room 101 under renovation and no slot left before end-sems.";
    comp.reallocationDueAt = ist("2026-12-10", "11:00"); // 7 days after cancellation
  }
  return comp;
});

// ───────────────────────── Results ─────────────────────────
// Hostel order: Aravali, Girnar, Himadri, Jwalamukhi, Kailash, Karakoram, Kumaon,
//               Nilgiri, Satpura, Shivalik, Udaigiri, Vindhyachal, Zanskar.
// Udaigiri and Vindhyachal have identical results everywhere, so they share a rank.

function normalised(scores: (number | null)[]): ResultEntry[] {
  const out: ResultEntry[] = [];
  scores.forEach((s, i) => {
    if (s !== null) out.push({ hostelId: HOSTEL_IDS[i], score100: Math.round(s * 100) });
  });
  return out;
}

function positions(map: Record<string, number>, absent: string[] = []): ResultEntry[] {
  return HOSTEL_IDS.filter((h) => !absent.includes(h)).map((h) => ({ hostelId: h, position: map[h] ?? 0 }));
}

const approved = (date: string) => ({ approvedAt: ist(date, "21:00"), approvedBy: "u-gsec" });

export const results: CompResult[] = [
  { compId: "c-solo-vocals", version: 1, ...approved("2026-09-13"), entries: normalised([72, 88.5, 64, 70, 81, 59, 90, 77, 85.25, 68, 74, 74, 61]) },
  { compId: "c-solo-dance", version: 1, ...approved("2026-10-11"), entries: normalised([80, 92, 66, 71, 75, 62, 84, 88, 79, 69, 73, 73, 58]) },
  { compId: "c-live-sketch", version: 1, ...approved("2026-08-30"), entries: normalised([77.5, 81, 69, 90, 72, 64, 79, 86, 83, 70, 75, 75, null]) },
  { compId: "c-creative-writing", version: 1, ...approved("2026-11-02"), entries: normalised([68, 85, 72, 66, 79, 61, 91, 74, 88, 70, 76, 76, 63]) },
  { compId: "c-nukkad", version: 1, ...approved("2026-09-27"), entries: positions({ kumaon: 1, girnar: 2, satpura: 3, aravali: 4 }, ["karakoram", "zanskar"]) },
  { compId: "c-pd", version: 1, ...approved("2026-10-25"), entries: positions({ satpura: 1, kumaon: 2, girnar: 3, nilgiri: 4 }, ["himadri"]) },
];

/** Results the Fine Arts secy submitted for Rangoli (awaiting approval). */
export const rangoliPendingEntries: ResultEntry[] = positions(
  { nilgiri: 1, girnar: 2, kailash: 3, satpura: 4 },
  ["karakoram", "zanskar", "shivalik"],
);
