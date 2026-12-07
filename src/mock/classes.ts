import type { Enrolment, PaidClass, Payment } from "@/types";
import { ist } from "@/lib/clock";
import { fakeId } from "@/lib/hash";

export const paidClasses: PaidClass[] = [
  {
    id: "cls-guitar",
    title: "Guitar Basics",
    clubId: "music",
    instructor: "Kunal Sethi",
    instructorBio: "Session guitarist, 12 years of teaching; ex-Music Club secretary.",
    schedule: "Sat & Sun, 10:00–11:30 AM",
    startDate: ist("2027-01-09", "10:00"),
    sessions: 8,
    fee: 2500,
    seats: 20,
    venue: "SAC Music Room",
    description: "Chords, strumming patterns and your first three songs. Bring your own acoustic guitar; a few club guitars are available.",
    openToGuests: true,
  },
  {
    id: "cls-western-dance",
    title: "Western Dance Workshop",
    clubId: "dance",
    instructor: "Natasha D'Souza",
    instructorBio: "Choreographer with 8 years of stage experience in hip-hop and contemporary.",
    schedule: "Tue & Thu, 7:00–8:30 PM",
    startDate: ist("2026-12-15", "19:00"),
    sessions: 6,
    fee: 1800,
    seats: 30,
    venue: "SAC Room 105",
    description: "Hip-hop and contemporary basics, ending with a short group routine.",
    openToGuests: true,
  },
  {
    id: "cls-photography",
    title: "Photography Workshop",
    clubId: "pfc",
    instructor: "Arvind Menon",
    instructorBio: "Documentary photographer; work published in national dailies.",
    schedule: "Sundays, 9:00 AM–12:00 PM",
    startDate: ist("2027-01-10", "09:00"),
    sessions: 4,
    fee: 3000,
    seats: 15,
    venue: "PFC Room + campus walks",
    description: "Exposure, composition, light and a guided photo walk. Any camera, including phones.",
    openToGuests: true,
  },
  {
    id: "cls-sketching",
    title: "Sketching for Beginners",
    clubId: "finearts",
    instructor: "Farah Khan",
    instructorBio: "Illustrator and art teacher; runs weekend sketch clubs in Delhi.",
    schedule: "Wednesdays, 6:00–7:30 PM",
    startDate: ist("2026-12-16", "18:00"),
    sessions: 5,
    fee: 1200,
    seats: 25,
    venue: "SAC Room 204",
    description: "Lines, shading and perspective; materials kit included.",
    openToGuests: false,
  },
];

const payers: [string, string, string | undefined][] = [
  ["Rohan Mehta", "cs1210001@iitd.ac.in", "u-member"],
  ["Sunil Mehta", "sunil.mehta@gmail.com", undefined],
  ["Pooja Agarwal", "bb1230044@iitd.ac.in", "u-member-2"],
  ["Anita Rao", "anita.rao64@gmail.com", undefined],
  ["Varun Gill", "ch1230011@iitd.ac.in", undefined],
  ["Kritika Jain", "kritika.jain@yahoo.com", undefined],
  ["Mohit Bansal", "ee1240088@iitd.ac.in", undefined],
  ["Lata Krishnan", "lata.k@gmail.com", undefined],
  ["Sahil Arora", "me1230142@iitd.ac.in", undefined],
  ["Nandini Shah", "nandini.shah@gmail.com", undefined],
];

const plan: [classId: string, payerIdx: number, day: string, method: "upi" | "card", refunded?: boolean][] = [
  ["cls-guitar", 0, "2026-11-20", "upi"],
  ["cls-guitar", 1, "2026-11-21", "card"],
  ["cls-guitar", 4, "2026-11-23", "upi"],
  ["cls-guitar", 6, "2026-11-28", "upi"],
  ["cls-guitar", 9, "2026-12-01", "card", true],
  ["cls-western-dance", 2, "2026-11-25", "upi"],
  ["cls-western-dance", 5, "2026-11-26", "card"],
  ["cls-western-dance", 8, "2026-11-30", "upi"],
  ["cls-western-dance", 3, "2026-12-02", "upi"],
  ["cls-western-dance", 7, "2026-12-04", "card"],
  ["cls-photography", 3, "2026-11-29", "card"],
  ["cls-photography", 9, "2026-12-03", "upi"],
  ["cls-photography", 4, "2026-12-05", "upi"],
  ["cls-sketching", 2, "2026-11-27", "upi"],
  ["cls-sketching", 6, "2026-12-01", "upi"],
  ["cls-sketching", 8, "2026-12-06", "card"],
];

export const payments: Payment[] = plan.map(([classId, pi, day, method, refunded], i) => {
  const [name, email, userId] = payers[pi];
  return {
    id: `rcpt-${String(2601 + i)}`,
    razorpayId: fakeId("pay_", `pay-${i}-${classId}`),
    classId,
    userId,
    payerName: name,
    payerEmail: email,
    amount: paidClasses.find((c) => c.id === classId)!.fee,
    method,
    status: refunded ? "refunded" : "captured",
    at: ist(day, `${10 + (i % 9)}:${i % 2 ? "15" : "40"}`),
  };
});

export const enrolments: Enrolment[] = payments
  .filter((p) => p.status === "captured")
  .map((p, i) => ({
    id: `enr-${i + 1}`,
    classId: p.classId,
    userId: p.userId,
    name: p.payerName,
    email: p.payerEmail,
    paymentId: p.id,
    at: p.at,
  }));
