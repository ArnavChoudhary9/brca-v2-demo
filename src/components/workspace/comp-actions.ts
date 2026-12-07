import { can } from "@/lib/can";
import type { Competition, Submission, User } from "@/types";

/** What a secretary may do with a comp right now. */
export function compActions(c: Competition, open: Submission[], now: number, user: User) {
  const mine = can(user, "comp.manage", { clubId: c.clubId });
  const pending = open.find((s) => s.status === "pending");
  return {
    mine,
    pending,
    edit: mine && ["draft", "scheduled"].includes(c.status) && !pending,
    results: mine && (c.status === "live" || (c.status === "scheduled" && Date.parse(c.startsAt) <= now)),
    cancel: mine && ["scheduled", "live"].includes(c.status),
  };
}

