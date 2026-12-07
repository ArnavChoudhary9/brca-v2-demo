import type { Enrolment, PaidClass, User } from "@/types";
import { can } from "./can";

export const seatsLeft = (enrolments: Enrolment[], c: PaidClass) => c.seats - enrolments.filter((e) => e.classId === c.id).length;

/** Why the current user can't enrol, or null if they can. */
export function enrolBlocker(user: User, c: PaidClass, enrolments: Enrolment[]): "signin" | "members" | "full" | "enrolled" | null {
  if (!can(user, "class.enrol")) return "signin";
  if (enrolments.some((e) => e.classId === c.id && e.userId === user.id)) return "enrolled";
  if (!c.openToGuests && user.role === "guest") return "members";
  if (seatsLeft(enrolments, c) <= 0) return "full";
  return null;
}
