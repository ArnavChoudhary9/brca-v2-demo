"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/shared/icon";
import { can } from "@/lib/can";
import { ROUTES, SECTION_LABEL, isActive, type NavSection } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { nextStep } from "@/lib/money";
import { useCurrentUser, useDemo } from "@/store";

const ORDER: NavSection[] = ["workspace", "leadership", "finance", "admin", "mine", "explore"];

export function useNavSections() {
  const user = useCurrentUser();
  return ORDER.map((section) => ({
    section,
    items: ROUTES.filter((r) => r.nav && r.section === section && (!r.action || can(user, r.action))),
  })).filter((g) => g.items.length > 0);
}

export function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = useNavSections();
  const user = useCurrentUser();
  const pendingApprovals = useDemo((s) => {
    const openBills = s.bills.filter((b) => ["submitted", "approved"].includes(b.status));
    if (user.role === "finance") return openBills.filter((b) => nextStep(b, s.config) === "finance_check").length;
    if (user.role === "fic") return openBills.filter((b) => nextStep(b, s.config) === "fic").length;
    return s.submissions.filter((x) => x.status === "pending").length + openBills.filter((b) => nextStep(b, s.config) === "leadership").length;
  });

  return (
    <nav className="space-y-5">
      {groups.map(({ section, items }) => (
        <div key={section}>
          <div className="mb-1.5 px-3 text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
            {SECTION_LABEL[section]}
          </div>
          <ul className="space-y-0.5">
            {items.map((r) => {
              const active = isActive(r.pattern, pathname);
              return (
                <li key={r.pattern}>
                  <Link
                    href={r.pattern}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon name={r.icon} className="size-4 shrink-0" />
                    <span className="flex-1 truncate">{r.label}</span>
                    {r.pattern === "/app/approvals" && pendingApprovals > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[10px] font-bold",
                          active ? "bg-amber text-plum" : "bg-amber/25 text-bronze",
                        )}
                      >
                        {pendingApprovals}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
