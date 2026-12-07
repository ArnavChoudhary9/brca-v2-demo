import type { Hostel } from "@/types";

export const hostels: Hostel[] = [
  { id: "aravali", name: "Aravali", short: "ARA", cultSecyName: "Manav Arora" },
  { id: "girnar", name: "Girnar", short: "GIR", cultSecyName: "Ananya Iyer", cultSecyUserId: "u-hostel-girnar" },
  { id: "himadri", name: "Himadri", short: "HIM", cultSecyName: "Shreya Ghosh" },
  { id: "jwalamukhi", name: "Jwalamukhi", short: "JWA", cultSecyName: "Yash Thakur" },
  { id: "kailash", name: "Kailash", short: "KAI", cultSecyName: "Diya Sinha" },
  { id: "karakoram", name: "Karakoram", short: "KAR", cultSecyName: "Parth Goel" },
  { id: "kumaon", name: "Kumaon", short: "KUM", cultSecyName: "Kabir Singh", cultSecyUserId: "u-hostel-kumaon" },
  { id: "nilgiri", name: "Nilgiri", short: "NIL", cultSecyName: "Aryan Dubey" },
  { id: "satpura", name: "Satpura", short: "SAT", cultSecyName: "Mihir Patil" },
  { id: "shivalik", name: "Shivalik", short: "SHI", cultSecyName: "Ritvik Bose" },
  { id: "udaigiri", name: "Udaigiri", short: "UDA", cultSecyName: "Sana Qureshi" },
  { id: "vindhyachal", name: "Vindhyachal", short: "VIN", cultSecyName: "Tejas Rana" },
  { id: "zanskar", name: "Zanskar", short: "ZAN", cultSecyName: "Ishaan Kohli" },
];

export const HOSTEL_IDS = hostels.map((h) => h.id);
