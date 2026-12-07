import type { RoleAssignment, User } from "@/types";
import { ist } from "@/lib/clock";

type Seed = Omit<User, "linkedLogins" | "mfa" | "passkeys" | "email"> &
  Partial<Pick<User, "linkedLogins" | "mfa" | "passkeys" | "email">>;

function u(s: Seed): User {
  return {
    email: s.email ?? `${s.kerberos}@iitd.ac.in`,
    linkedLogins: s.linkedLogins ?? { kerberos: !!s.kerberos, google: false },
    mfa: s.mfa ?? "none",
    passkeys: s.passkeys ?? [],
    ...s,
  };
}

/** The "visitor" is the Public role: no account. */
export const PUBLIC_USER_ID = "u-public";

export const users: User[] = [
  // Leadership
  u({ id: "u-gsec", name: "Aditya Rao", role: "gsec", kerberos: "ee1210231", title: "General Secretary, BRCA", hostelId: "satpura", mfa: "passkey", passkeys: [{ id: "pk1", label: "MacBook Touch ID", addedAt: ist("2026-08-02", "11:20") }] }),
  u({ id: "u-dgsec", name: "Priya Nair", role: "dgsec", kerberos: "me1220118", title: "Deputy General Secretary, BRCA", hostelId: "kailash" }),
  u({ id: "u-fic", name: "Prof. S. K. Verma", role: "fic", kerberos: "skverma", email: "skverma@iitd.ac.in", title: "Faculty-in-Charge, BRCA", mfa: "passkey", passkeys: [{ id: "pk2", label: "YubiKey 5C", addedAt: ist("2026-07-20", "16:05") }] }),

  // Finance (two people for the two-person rule)
  u({ id: "u-fin-a", name: "Neha Gupta", role: "finance", kerberos: "brcafin01", title: "Finance Officer (A)", mfa: "totp" }),
  u({ id: "u-fin-b", name: "Rajesh Kumar", role: "finance", kerberos: "brcafin02", title: "Finance Officer (B)" }),

  // Admin
  u({ id: "u-admin-a", name: "Sunita Sharma", role: "admin", kerberos: "brcaadm01", title: "BRCA Office Admin", mfa: "passkey", passkeys: [{ id: "pk3", label: "Office PC Windows Hello", addedAt: ist("2026-07-18", "10:00") }] }),
  u({ id: "u-admin-b", name: "Vikram Joshi", role: "admin", kerberos: "brcaadm02", title: "Inventory & Store Admin" }),

  // Club secretaries
  u({ id: "u-music", name: "Arjun Malhotra", role: "club_secy", kerberos: "cs1210045", title: "Music Secretary", clubId: "music", hostelId: "girnar", linkedLogins: { kerberos: true, google: true } }),
  u({ id: "u-music-2", name: "Ishita Banerjee", role: "club_secy", kerberos: "ph1220067", title: "Music Secretary", clubId: "music", hostelId: "himadri" }),
  u({ id: "u-dance", name: "Sneha Reddy", role: "club_secy", kerberos: "bb1210093", title: "Dance Secretary", clubId: "dance", hostelId: "kailash" }),
  u({ id: "u-dance-2", name: "Karan Bhatia", role: "club_secy", kerberos: "ce1220014", title: "Dance Secretary", clubId: "dance", hostelId: "aravali" }),
  u({ id: "u-dramatics", name: "Aman Chawla", role: "club_secy", kerberos: "ch1210152", title: "Dramatics Secretary", clubId: "dramatics", hostelId: "nilgiri" }),
  u({ id: "u-finearts", name: "Tanvi Deshpande", role: "club_secy", kerberos: "ar1210008", title: "Fine Arts Secretary", clubId: "finearts", hostelId: "udaigiri" }),
  u({ id: "u-literary", name: "Nikhil Menon", role: "club_secy", kerberos: "hs1210022", title: "Literary Secretary", clubId: "literary", hostelId: "kumaon" }),
  u({ id: "u-debating", name: "Riya Saxena", role: "club_secy", kerberos: "ee1220176", title: "Debating Secretary", clubId: "debating", hostelId: "himadri" }),
  u({ id: "u-quizzing", name: "Siddharth Pillai", role: "club_secy", kerberos: "mt1210061", title: "Quizzing Secretary", clubId: "quizzing", hostelId: "karakoram" }),
  u({ id: "u-pfc", name: "Devansh Kulkarni", role: "club_secy", kerberos: "me1210140", title: "PFC Secretary", clubId: "pfc", hostelId: "shivalik" }),

  // Hostel cultural secretaries
  u({ id: "u-hostel-girnar", name: "Ananya Iyer", role: "hostel_secy", kerberos: "cs1220087", title: "Cultural Secretary, Girnar", hostelId: "girnar" }),
  u({ id: "u-hostel-kumaon", name: "Kabir Singh", role: "hostel_secy", kerberos: "ee1220203", title: "Cultural Secretary, Kumaon", hostelId: "kumaon" }),

  // Members (any IITD student)
  u({ id: "u-member", name: "Rohan Mehta", role: "member", kerberos: "cs1210001", title: "B.Tech CSE, 3rd year", hostelId: "zanskar" }),
  u({ id: "u-member-2", name: "Pooja Agarwal", role: "member", kerberos: "bb1230044", title: "B.Tech Biotech, 2nd year", hostelId: "himadri", linkedLogins: { kerberos: true, google: true } }),
  u({ id: "u-member-3", name: "Harsh Vardhan Jain", role: "member", kerberos: "me1240019", title: "B.Tech Mech, 1st year", hostelId: "jwalamukhi" }),

  // Guests (Google sign-in)
  u({ id: "u-guest", name: "Meera Kapoor", role: "guest", email: "meera.kapoor@gmail.com", title: "Parent", linkedLogins: { kerberos: false, google: true } }),
  u({ id: "u-guest-2", name: "Rahul Khanna", role: "guest", email: "rahul.khanna92@gmail.com", title: "Alumnus", linkedLogins: { kerberos: false, google: true } }),
];

const T_START = ist("2026-07-15");
const T_END = ist("2027-06-30", "23:59");

export const roleAssignments: RoleAssignment[] = users
  .filter((x) => !["guest", "member"].includes(x.role))
  .map((x) => ({
    id: `ra-${x.id}`,
    userId: x.id,
    role: x.role,
    clubId: x.clubId,
    hostelId: x.role === "hostel_secy" ? x.hostelId : undefined,
    tenureId: "t2627",
    start: T_START,
    end: T_END,
    status: "active" as const,
  }));
