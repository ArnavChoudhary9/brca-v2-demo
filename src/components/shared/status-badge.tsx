import { cn } from "@/lib/utils";

// Consistent status colours (KT §8): Draft grey, Pending amber, Approved/Final green,
// Rejected/Cancelled red, Released blue.
type Tone = "grey" | "amber" | "green" | "red" | "blue" | "plum";

const TONE: Record<Tone, string> = {
  grey: "bg-muted text-muted-foreground border-border",
  amber: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  green: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  red: "bg-red-100 text-red-900 border-red-300 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30",
  blue: "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  plum: "bg-primary/10 text-primary border-primary/20",
};

const STATUS: Record<string, [string, Tone]> = {
  // generic / submissions
  draft: ["Draft", "grey"],
  pending: ["Pending", "amber"],
  approved: ["Approved", "green"],
  rejected: ["Rejected", "red"],
  withdrawn: ["Withdrawn", "grey"],
  returned: ["Returned for changes", "amber"],
  // competitions
  scheduled: ["Scheduled", "plum"],
  live: ["Live", "red"],
  results_pending: ["Results pending approval", "amber"],
  final: ["Final", "green"],
  cancelled: ["Cancelled", "red"],
  // bills
  submitted: ["Submitted", "amber"],
  ready_for_release: ["Ready for release", "green"],
  released: ["Released", "blue"],
  // tenures
  upcoming: ["Upcoming", "plum"],
  active: ["Active", "green"],
  archive: ["Archive", "grey"],
  completed: ["Completed", "blue"],
  ended: ["Ended", "grey"],
  // inventory / borrow
  available: ["Available", "green"],
  on_loan: ["On loan", "blue"],
  missing: ["Missing", "red"],
  written_off: ["Written off", "grey"],
  requested: ["Requested", "amber"],
  handed_over: ["Handed over", "blue"],
  overdue: ["Overdue", "red"],
  // payments / rooms
  captured: ["Captured", "green"],
  refunded: ["Refunded", "grey"],
  open: ["Open", "amber"],
  closed: ["Closed", "grey"],
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const [text, tone] = STATUS[status] ?? [status, "grey" as Tone];
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {status === "live" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {label ?? text}
    </span>
  );
}

export function ToneBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap [&>svg]:size-3", TONE[tone], className)}>
      {children}
    </span>
  );
}
