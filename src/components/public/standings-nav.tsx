"use client";

import Link from "next/link";
import { useDemo } from "@/store";
import { cn } from "@/lib/utils";

/** Overall + per-club tabs. Each tab is a real URL so it can be shared. */
export function StandingsNav({ active }: { active: string }) {
  const clubs = useDemo((s) => s.clubs);
  const tabs = [{ id: "overall", label: "BRCA Trophy", href: "/standings", color: undefined as string | undefined }, ...clubs.map((c) => ({ id: c.id, label: c.short, href: `/standings/${c.id}`, color: c.color }))];
  return (
    <nav aria-label="Standings" className="-mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={active === t.id ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
            active === t.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
          )}
        >
          {t.color && <span className="size-2 rounded-full" style={{ backgroundColor: t.color }} />}
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
