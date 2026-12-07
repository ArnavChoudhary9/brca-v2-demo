"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Megaphone, Pin } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { FilterSelect } from "@/components/public/filter-select";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";

export default function AnnouncementsPage() {
  const { data: announcements, isLoading } = useDemoQuery(["announcements"], (s) => s.announcements);
  const clubs = useDemo((s) => s.clubs);
  const users = useDemo((s) => s.users);
  const [club, setClub] = useState("all");
  const list = useMemo(
    () =>
      announcements
        .filter((a) => club === "all" || (club === "brca" ? !a.clubId : a.clubId === club))
        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Date.parse(b.at) - Date.parse(a.at)),
    [announcements, club],
  );
  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        title="Announcements"
        description="News from BRCA and the clubs."
        actions={
          <FilterSelect
            label="From"
            value={club}
            onChange={setClub}
            options={[{ value: "all", label: "Everyone" }, { value: "brca", label: "BRCA" }, ...clubs.map((c) => ({ value: c.id, label: c.short }))]}
          />
        }
      />
      {list.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements" description="Nothing posted here yet." />
      ) : (
        <ul className="space-y-3">
          {list.map((a) => {
            const author = users.find((u) => u.id === a.authorId);
            return (
              <li key={a.id}>
                <Link href={`/announcements/${a.id}`} className="block rounded-xl border bg-card p-4 transition-shadow hover:shadow-md sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {a.pinned && (
                      <span className="inline-flex items-center gap-1 font-semibold text-bronze">
                        <Pin className="size-3" /> Pinned
                      </span>
                    )}
                    {a.clubId ? <ClubChip clubId={a.clubId} /> : <span className="font-semibold text-foreground">BRCA</span>}
                    <DateIST iso={a.at} mode="date" />
                    {author && <span>· {author.title ?? author.name}</span>}
                  </div>
                  <h2 className="mt-1.5 font-serif text-xl font-semibold">{a.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
