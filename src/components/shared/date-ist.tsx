"use client";

import { fmtDate, fmtDateTime, relative } from "@/lib/format";
import { useNow } from "@/store";

export function DateIST({ iso, mode = "datetime" }: { iso: string; mode?: "date" | "datetime" | "relative" }) {
  const now = useNow();
  const full = fmtDateTime(iso);
  const text = mode === "date" ? fmtDate(iso) : mode === "relative" ? relative(iso, now) : full;
  return (
    <time dateTime={iso} title={full} className="tabular-nums">
      {text}
    </time>
  );
}
