"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, KeyRound, Search, ShieldAlert, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { UserAvatar } from "@/components/shared/user-avatar";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { MfaBanner } from "@/components/shared/mfa";
import { FilterSelect } from "@/components/public/filter-select";
import { ROLE_LABEL, ROLE_SHORT } from "@/lib/can";
import { fmtDate, istInput } from "@/lib/format";
import { ist } from "@/lib/clock";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import type { Role, RoleAssignment, User } from "@/types";

export default function UsersPage() {
  return (
    <Guard action="users.manage" what="Users & roles">
      <Body />
    </Guard>
  );
}

const ASSIGNABLE: Role[] = ["gsec", "dgsec", "fic", "finance", "admin", "club_secy", "hostel_secy"];

function Body() {
  const { data: users, isLoading } = useDemoQuery(["users"], (s) => s.users);
  const assignments = useDemo((s) => s.roleAssignments);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [mfa, setMfa] = useState("all");
  const [assignFor, setAssignFor] = useState<User | null>(null);
  const [detail, setDetail] = useState<User | null>(null);

  const list = useMemo(() => {
    const needle = q.toLowerCase();
    return users
      .filter((u) => role === "all" || u.role === role)
      .filter((u) => mfa === "all" || (mfa === "none" ? u.mfa === "none" : u.mfa !== "none"))
      .filter((u) => !needle || `${u.name} ${u.kerberos ?? ""} ${u.email} ${u.title ?? ""}`.toLowerCase().includes(needle));
  }, [users, q, role, mfa]);

  const scopeOf = (a: RoleAssignment) => (a.clubId ? clubs.find((c) => c.id === a.clubId)?.short : a.hostelId ? hostels.find((h) => h.id === a.hostelId)?.name : undefined);

  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Everyone with a portal account, their sign-in methods and their role assignments per tenure."
        actions={
          <Button onClick={() => setAssignFor(users.find((u) => u.role === "member") ?? users[0])}>
            <UserPlus /> Assign role
          </Button>
        }
      />
      <MfaBanner />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, Kerberos, email" className="pl-9" />
        </div>
        <FilterSelect label="Role" value={role} onChange={setRole} options={[{ value: "all", label: "Any role" }, ...([...ASSIGNABLE, "member", "guest"] as Role[]).map((r) => ({ value: r, label: ROLE_SHORT[r] }))]} />
        <FilterSelect label="MFA" value={mfa} onChange={setMfa} options={[{ value: "all", label: "Any MFA" }, { value: "on", label: "MFA on" }, { value: "none", label: "No MFA" }]} />
        <p className="text-sm text-muted-foreground sm:ml-auto sm:self-center">{list.length} people</p>
      </div>
      <Card className="py-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Roles this tenure</TableHead>
                <TableHead>Logins</TableHead>
                <TableHead>MFA</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((u) => {
                const mine = assignments.filter((a) => a.userId === u.id && a.status !== "ended");
                return (
                  <TableRow key={u.id} className="cursor-pointer" onClick={() => setDetail(u)}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={u.name} role={u.role} />
                        <div className="min-w-0">
                          <p className="font-medium whitespace-nowrap">{u.name}</p>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">{u.kerberos ?? u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {mine.length === 0 && <span className="text-xs text-muted-foreground">{ROLE_SHORT[u.role]}</span>}
                        {mine.map((a) => (
                          <ToneBadge key={a.id} tone={a.status === "active" ? "plum" : "amber"}>
                            {ROLE_SHORT[a.role]}
                            {scopeOf(a) && ` · ${scopeOf(a)}`}
                            {a.status === "upcoming" && " (next)"}
                          </ToneBadge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {[u.linkedLogins.kerberos && "Kerberos", u.linkedLogins.google && "Google"].filter(Boolean).join(" + ")}
                    </TableCell>
                    <TableCell>
                      {u.mfa === "passkey" ? (
                        <ToneBadge tone="green">
                          <BadgeCheck /> Passkey
                        </ToneBadge>
                      ) : u.mfa === "totp" ? (
                        <ToneBadge tone="blue">
                          <KeyRound /> App
                        </ToneBadge>
                      ) : (
                        <ToneBadge tone="grey">None</ToneBadge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssignFor(u);
                        }}
                      >
                        Assign
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
      {assignFor && <AssignDialog key={assignFor.id} initial={assignFor} onClose={() => setAssignFor(null)} />}
      <UserSheet user={detail} onClose={() => setDetail(null)} onAssign={(u) => setAssignFor(u)} />
    </>
  );
}

function UserSheet({ user, onClose, onAssign }: { user: User | null; onClose: () => void; onAssign: (u: User) => void }) {
  const assignments = useDemo((s) => s.roleAssignments);
  const tenures = useDemo((s) => s.tenures);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const end = useDemo((s) => s.endAssignment);
  const mine = user ? assignments.filter((a) => a.userId === user.id) : [];
  return (
    <Sheet open={!!user} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {user && (
          <>
            <SheetHeader>
              <SheetTitle>{user.name}</SheetTitle>
              <SheetDescription>
                {user.title ?? ROLE_LABEL[user.role]} · {user.email}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6 text-sm">
              <div className="flex flex-wrap gap-2">
                <ToneBadge tone="grey">Kerberos {user.linkedLogins.kerberos ? "✓" : "–"}</ToneBadge>
                <ToneBadge tone="grey">Google {user.linkedLogins.google ? "✓" : "–"}</ToneBadge>
                {user.mfa === "none" && (
                  <ToneBadge tone="amber">
                    <ShieldAlert /> No MFA
                  </ToneBadge>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Role assignments</h3>
                {mine.length === 0 ? (
                  <p className="text-muted-foreground">No roles assigned.</p>
                ) : (
                  <ul className="divide-y rounded-lg border">
                    {mine.map((a) => (
                      <li key={a.id} className="flex items-center gap-2 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {ROLE_LABEL[a.role]}
                            {a.clubId && `, ${clubs.find((c) => c.id === a.clubId)?.name}`}
                            {a.hostelId && `, ${hostels.find((h) => h.id === a.hostelId)?.name}`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {tenures.find((t) => t.id === a.tenureId)?.label} · {fmtDate(a.start)} – {fmtDate(a.end)}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                        {a.status !== "ended" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              end(a.id);
                              toast.success("Assignment ended");
                            }}
                          >
                            End
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button onClick={() => onAssign(user)}>
                <UserPlus /> Assign a role
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function AssignDialog({ initial, onClose }: { initial: User; onClose: () => void }) {
  const users = useDemo((s) => s.users);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const tenures = useDemo((s) => s.tenures);
  const assign = useDemo((s) => s.assignRole);
  const choices = tenures.filter((t) => t.status === "active" || t.status === "upcoming");
  const [userId, setUserId] = useState(initial.id);
  const [role, setRole] = useState<Role>(ASSIGNABLE.includes(initial.role) ? initial.role : "club_secy");
  const [clubId, setClubId] = useState(initial.clubId ?? clubs[0].id);
  const [hostelId, setHostelId] = useState(initial.hostelId ?? hostels[0].id);
  const [tenureId, setTenureId] = useState(choices[0]?.id ?? "");
  const tenure = tenures.find((t) => t.id === tenureId);
  const [start, setStart] = useState(tenure ? istInput(tenure.start).date : "");
  const [end, setEnd] = useState(tenure ? istInput(tenure.end).date : "");

  const pickTenure = (id: string) => {
    setTenureId(id);
    const t = tenures.find((x) => x.id === id);
    if (t) {
      setStart(istInput(t.start).date);
      setEnd(istInput(t.end).date);
    }
  };

  const save = () => {
    if (!start || !end || end < start) return toast.error("Pick a valid date range");
    assign({
      userId,
      role,
      clubId: role === "club_secy" ? clubId : undefined,
      hostelId: role === "hostel_secy" ? hostelId : undefined,
      tenureId,
      start: ist(start),
      end: ist(end, "23:59"),
    });
    toast.success("Role assigned", { description: `${users.find((u) => u.id === userId)?.name} · ${ROLE_SHORT[role]} · ${tenure?.label}` });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign a role</DialogTitle>
          <DialogDescription>The person is notified. In the prototype the role switcher keeps their demo persona.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 block">Person</Label>
            <FilterSelect label="Person" value={userId} onChange={setUserId} options={users.filter((u) => u.kerberos).map((u) => ({ value: u.id, label: `${u.name} · ${u.kerberos}` }))} className="w-full" />
          </div>
          <div>
            <Label className="mb-1.5 block">Role</Label>
            <FilterSelect label="Role" value={role} onChange={(v) => setRole(v as Role)} options={ASSIGNABLE.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} className="w-full" />
          </div>
          {role === "club_secy" && (
            <div>
              <Label className="mb-1.5 block">Club</Label>
              <FilterSelect label="Club" value={clubId} onChange={setClubId} options={clubs.map((c) => ({ value: c.id, label: c.name }))} className="w-full" />
            </div>
          )}
          {role === "hostel_secy" && (
            <div>
              <Label className="mb-1.5 block">Hostel</Label>
              <FilterSelect label="Hostel" value={hostelId} onChange={setHostelId} options={hostels.map((h) => ({ value: h.id, label: h.name }))} className="w-full" />
            </div>
          )}
          <div>
            <Label className="mb-1.5 block">Tenure</Label>
            <FilterSelect label="Tenure" value={tenureId} onChange={pickTenure} options={choices.map((t) => ({ value: t.id, label: `${t.label} (${t.status})` }))} className="w-full" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ra-start" className="mb-1.5 block">
                From
              </Label>
              <Input id="ra-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ra-end" className="mb-1.5 block">
                To
              </Label>
              <Input id="ra-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Assign</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
