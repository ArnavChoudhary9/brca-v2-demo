"use client";

import Link from "next/link";
import { useState } from "react";
import { BadgeCheck, CircleCheck, Fingerprint, GraduationCap, KeyRound, Link2, Loader2, Package, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { DateIST } from "@/components/shared/date-ist";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { PasskeyDialog } from "@/components/shared/mfa";
import { BorrowStatus, useHolderLabel } from "@/components/inventory/bits";
import { ROLE_LABEL, ROLE_SHORT } from "@/lib/can";
import { inr } from "@/lib/format";
import { isOverdue } from "@/lib/inventory";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo, useNow } from "@/store";
import type { User } from "@/types";

export default function MePage() {
  return (
    <Guard action="notifications.view" what="My profile">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { isLoading } = useDemoQuery(["me", user.id], () => null);
  const club = useDemo((s) => s.clubs.find((c) => c.id === user.clubId));
  const hostel = useDemo((s) => s.hostels.find((h) => h.id === user.hostelId));
  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader title="My profile" description="Your sign-in methods, security, classes and borrowed items." />
      <Card className="mb-6">
        <CardContent className="flex flex-wrap items-center gap-4 pt-5">
          <UserAvatar name={user.name} role={user.role} className="size-14 text-lg" />
          <div className="min-w-0 flex-1">
            <p className="font-serif text-2xl font-semibold">{user.name}</p>
            <p className="text-sm text-muted-foreground">
              {user.title ?? ROLE_LABEL[user.role]}
              {club && ` · ${club.name}`}
              {hostel && ` · ${hostel.name} hostel`}
            </p>
          </div>
          <div className="text-right text-sm">
            <ToneBadge tone="plum">{ROLE_SHORT[user.role]}</ToneBadge>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{user.kerberos ?? user.email}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Logins user={user} />
        <Security user={user} />
        <Enrolments user={user} />
        <Borrowed user={user} />
        <Roles user={user} />
      </div>
    </>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1S8.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}

function Logins({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  const rows = [
    { key: "kerberos" as const, label: "IITD Kerberos", icon: <KeyRound className="size-5 text-primary" />, linked: user.linkedLogins.kerberos, detail: user.kerberos, na: !user.kerberos ? "For IITD students and staff only" : undefined },
    { key: "google" as const, label: "Google", icon: <GoogleG />, linked: user.linkedLogins.google, detail: user.linkedLogins.google ? (user.role === "guest" ? user.email : googleEmail(user)) : undefined },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2 className="size-4" /> Linked logins
        </CardTitle>
        <CardDescription>Sign in with any linked account. They all open the same profile.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 p-3">
              {r.icon}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{r.label}</p>
                <p className="truncate text-xs text-muted-foreground">{r.linked ? r.detail : (r.na ?? "Not linked")}</p>
              </div>
              {r.linked ? (
                <ToneBadge tone="green">
                  <CircleCheck /> Linked
                </ToneBadge>
              ) : r.na ? null : (
                <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                  Link
                </Button>
              )}
            </li>
          ))}
        </ul>
        {user.linkedLogins.google && user.linkedLogins.kerberos && <p className="mt-3 text-xs text-muted-foreground">Both sign-in methods are linked.</p>}
      </CardContent>
      <LinkGoogleDialog user={user} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

const googleEmail = (u: User) => `${u.name.toLowerCase().replace(/[^a-z ]/g, "").trim().split(/\s+/).join(".")}@gmail.com`;

function LinkGoogleDialog({ user, open, onOpenChange }: { user: User; open: boolean; onOpenChange: (o: boolean) => void }) {
  const link = useDemo((s) => s.linkLogin);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GoogleG /> Link a Google account
          </DialogTitle>
          <DialogDescription>Prototype: no real Google sign-in. Choose the account to link.</DialogDescription>
        </DialogHeader>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setTimeout(() => {
              link("google");
              setBusy(false);
              onOpenChange(false);
            }, 900);
          }}
          className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-accent"
        >
          <UserAvatar name={user.name} role={user.role} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{googleEmail(user)}</span>
          </span>
          {busy && <Loader2 className="size-4 animate-spin" />}
        </button>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Security({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="size-4" /> Passkeys and MFA
        </CardTitle>
        <CardDescription>Passkeys use your fingerprint, face or screen lock and can&apos;t be phished.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {user.mfa === "passkey" ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            <BadgeCheck className="size-4" /> Protected with a passkey
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-sm text-bronze">
            <ShieldAlert className="size-4" /> {user.mfa === "totp" ? "Authenticator app only. Add a passkey for stronger protection." : "No second factor yet."}
          </p>
        )}
        {user.passkeys.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {user.passkeys.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3 text-sm">
                <Fingerprint className="size-5 text-primary" />
                <span className="flex-1 font-medium">{p.label}</span>
                <span className="text-xs text-muted-foreground">
                  Added <DateIST iso={p.addedAt} mode="date" />
                </span>
              </li>
            ))}
          </ul>
        )}
        <Button variant={user.passkeys.length ? "outline" : "default"} onClick={() => setOpen(true)}>
          <KeyRound /> {user.passkeys.length ? "Add another passkey" : "Set up a passkey"}
        </Button>
      </CardContent>
      <PasskeyDialog open={open} onOpenChange={setOpen} />
    </Card>
  );
}

function Enrolments({ user }: { user: User }) {
  const enrolments = useDemo((s) => s.enrolments);
  const classes = useDemo((s) => s.paidClasses);
  const payments = useDemo((s) => s.payments);
  const mine = enrolments.filter((e) => e.userId === user.id);
  const refunded = payments.filter((p) => p.userId === user.id && p.status === "refunded");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GraduationCap className="size-4" /> My classes
        </CardTitle>
      </CardHeader>
      <CardContent>
        {mine.length === 0 && refunded.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No classes yet.{" "}
            <Link href="/classes" className="underline">
              Browse paid classes
            </Link>
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {mine.map((e) => {
              const c = classes.find((x) => x.id === e.classId);
              return (
                <li key={e.id}>
                  <Link href={`/classes/success?receipt=${e.paymentId}`} className="flex items-center gap-3 p-3 hover:bg-accent">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c?.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {c?.schedule} · receipt <span className="font-mono">{e.paymentId}</span>
                      </p>
                    </div>
                    <span className="text-sm tabular-nums">{c && inr(c.fee)}</span>
                  </Link>
                </li>
              );
            })}
            {refunded.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3 opacity-70">
                <p className="min-w-0 flex-1 truncate text-sm">{classes.find((x) => x.id === p.classId)?.title}</p>
                <StatusBadge status="refunded" />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Borrowed({ user }: { user: User }) {
  const now = useNow();
  const label = useHolderLabel();
  const borrows = useDemo((s) => s.borrowRequests);
  const items = useDemo((s) => s.inventory);
  const mine = borrows.filter((b) => b.requesterId === user.id && b.status !== "rejected").slice(0, 6);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="size-4" /> Items I&apos;ve borrowed
        </CardTitle>
      </CardHeader>
      <CardContent>
        {mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing borrowed. Club and hostel secretaries borrow items from the Inventory page.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {mine.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{items.find((i) => i.id === b.itemId)?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    from {label(b.lender)} · due <DateIST iso={b.dueAt} mode="date" />
                  </p>
                </div>
                {isOverdue(b, now) ? <ToneBadge tone="red">Overdue</ToneBadge> : <BorrowStatus b={b} />}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Roles({ user }: { user: User }) {
  const assignments = useDemo((s) => s.roleAssignments);
  const tenures = useDemo((s) => s.tenures);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const mine = assignments.filter((a) => a.userId === user.id);
  if (mine.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound className="size-4" /> My roles
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {mine.map((a) => (
            <li key={a.id} className="flex items-center gap-3 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {ROLE_LABEL[a.role]}
                  {a.clubId && `, ${clubs.find((c) => c.id === a.clubId)?.name}`}
                  {a.hostelId && `, ${hostels.find((h) => h.id === a.hostelId)?.name}`}
                </p>
                <p className="text-xs text-muted-foreground">Tenure {tenures.find((t) => t.id === a.tenureId)?.label}</p>
              </div>
              <StatusBadge status={a.status} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
