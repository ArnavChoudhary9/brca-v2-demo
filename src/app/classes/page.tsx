"use client";

import Link from "next/link";
import { CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { ClubChip } from "@/components/shared/club-chip";
import { ToneBadge } from "@/components/shared/status-badge";
import { fmtDate, inr } from "@/lib/format";
import { seatsLeft } from "@/lib/classes";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";

export default function ClassesPage() {
  const { data: classes, isLoading } = useDemoQuery(["classes"], (s) => s.paidClasses);
  const enrolments = useDemo((s) => s.enrolments);
  const user = useCurrentUser();
  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        title="Paid classes"
        description="Short courses run by BRCA clubs. Anyone signed in with Google (parents, alumni, outsiders) or Kerberos can enrol and pay online."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {classes.map((c) => {
          const left = seatsLeft(enrolments, c);
          const mine = enrolments.some((e) => e.classId === c.id && e.userId === user.id);
          return (
            <Link key={c.id} href={`/classes/${c.id}`} className="group">
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardContent className="flex h-full flex-col gap-3 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {c.clubId && <ClubChip clubId={c.clubId} />}
                    {!c.openToGuests && <ToneBadge tone="plum">IITD members only</ToneBadge>}
                    {mine && <ToneBadge tone="green">You&apos;re enrolled</ToneBadge>}
                  </div>
                  <div>
                    <h2 className="font-serif text-2xl font-semibold group-hover:underline">{c.title}</h2>
                    <p className="text-sm text-muted-foreground">with {c.instructor}</p>
                  </div>
                  <p className="line-clamp-2 text-sm">{c.description}</p>
                  <ul className="mt-auto grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                    <li className="flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" /> Starts {fmtDate(c.startDate)}
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Clock className="size-3.5" /> {c.schedule}
                    </li>
                    <li className="flex items-center gap-1.5">
                      <MapPin className="size-3.5" /> {c.venue}
                    </li>
                    <li className="flex items-center gap-1.5">
                      <Users className="size-3.5" /> {left > 0 ? `${left} of ${c.seats} seats left` : "Full"}
                    </li>
                  </ul>
                  <div className="flex items-end justify-between border-t pt-3">
                    <p className="font-serif text-2xl font-semibold tabular-nums">{inr(c.fee)}</p>
                    <p className="text-xs text-muted-foreground">{c.sessions} sessions</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
