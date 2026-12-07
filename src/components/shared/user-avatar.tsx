import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

const ROLE_BG: Record<Role, string> = {
  public: "bg-muted text-muted-foreground",
  guest: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200",
  member: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  hostel_secy: "bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200",
  club_secy: "bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200",
  admin: "bg-slate-200 text-slate-900 dark:bg-slate-500/25 dark:text-slate-200",
  finance: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  dgsec: "bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200",
  gsec: "bg-primary text-primary-foreground",
  fic: "bg-bronze text-white",
};

export function UserAvatar({ name, role, className }: { name: string; role: Role; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold select-none",
        ROLE_BG[role],
        className,
      )}
      aria-hidden
    >
      {role === "public" ? "?" : initials(name)}
    </span>
  );
}
