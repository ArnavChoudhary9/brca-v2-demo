"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CalendarDays, CircleCheck, Clock, GraduationCap, LogIn, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { ClubChip } from "@/components/shared/club-chip";
import { ToneBadge } from "@/components/shared/status-badge";
import { CheckoutDialog } from "@/components/classes/checkout";
import { fmtDate, inr } from "@/lib/format";
import { enrolBlocker, seatsLeft } from "@/lib/classes";
import { useCurrentUser, useDemo } from "@/store";
import type { PaidClass } from "@/types";

export default function ClassPage() {
  const { id } = useParams<{ id: string }>();
  const cls = useDemo((s) => s.paidClasses.find((c) => c.id === id));
  if (!cls) return <Missing what="Class" href="/classes" back="all classes" />;
  return <Body cls={cls} />;
}

function Body({ cls }: { cls: PaidClass }) {
  const user = useCurrentUser();
  const enrolments = useDemo((s) => s.enrolments);
  const [open, setOpen] = useState(false);
  const left = seatsLeft(enrolments, cls);
  const blocker = enrolBlocker(user, cls, enrolments);
  const mine = enrolments.find((e) => e.classId === cls.id && e.userId === user.id);

  const facts = [
    { icon: CalendarDays, label: "Starts", value: fmtDate(cls.startDate) },
    { icon: Clock, label: "Schedule", value: cls.schedule },
    { icon: GraduationCap, label: "Sessions", value: `${cls.sessions} sessions` },
    { icon: MapPin, label: "Venue", value: cls.venue },
  ];

  return (
    <>
      <Link href="/classes" className="text-sm text-muted-foreground hover:underline">
        ← All classes
      </Link>
      <PageHeader
        className="mt-2"
        eyebrow={<span className="inline-flex items-center gap-2">{cls.clubId && <ClubChip clubId={cls.clubId} />} Paid class</span>}
        title={cls.title}
        description={`with ${cls.instructor}`}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="space-y-4 pt-5">
              <p>{cls.description}</p>
              <dl className="grid gap-3 sm:grid-cols-2">
                {facts.map((f) => (
                  <div key={f.label} className="flex items-start gap-2.5">
                    <f.icon className="mt-0.5 size-4 text-bronze" />
                    <div>
                      <dt className="text-xs text-muted-foreground">{f.label}</dt>
                      <dd className="text-sm font-medium">{f.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>About the instructor</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">{cls.instructor}</p>
              <p className="text-sm text-muted-foreground">{cls.instructorBio}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit lg:sticky lg:top-20">
          <CardContent className="space-y-4 pt-5">
            <p className="font-serif text-4xl font-semibold tabular-nums">{inr(cls.fee)}</p>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5">
                  <Users className="size-4" /> Seats
                </span>
                <span className="tabular-nums">{left > 0 ? `${left} of ${cls.seats} left` : "Full"}</span>
              </div>
              <Progress value={((cls.seats - left) / cls.seats) * 100} aria-label="Seats taken" />
            </div>
            {!cls.openToGuests && <ToneBadge tone="plum">IITD members only</ToneBadge>}

            {blocker === null && (
              <Button className="h-11 w-full text-base" onClick={() => setOpen(true)}>
                Enrol and pay
              </Button>
            )}
            {blocker === "signin" && (
              <>
                <Button asChild className="h-11 w-full text-base">
                  <Link href="/login">
                    <LogIn /> Sign in to enrol
                  </Link>
                </Button>
                <p className="text-xs text-muted-foreground">Parents and guests can continue with Google.</p>
              </>
            )}
            {blocker === "enrolled" && mine && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-50 p-3 text-sm dark:bg-emerald-500/10">
                <p className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                  <CircleCheck className="size-4" /> You&apos;re enrolled
                </p>
                <Link href={`/classes/success?receipt=${mine.paymentId}`} className="text-xs underline">
                  View receipt {mine.paymentId}
                </Link>
              </div>
            )}
            {blocker === "members" && <p className="text-sm text-muted-foreground">This class is only open to IITD students and staff. Sign in with Kerberos to enrol.</p>}
            {blocker === "full" && <p className="text-sm text-muted-foreground">All seats are taken.</p>}
          </CardContent>
        </Card>
      </div>
      {blocker === null && <CheckoutDialog cls={cls} open={open} onOpenChange={setOpen} />}
    </>
  );
}
