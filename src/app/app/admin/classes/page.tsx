"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { ClubChip } from "@/components/shared/club-chip";
import { ToneBadge } from "@/components/shared/status-badge";
import { FilterSelect } from "@/components/public/filter-select";
import { ist } from "@/lib/clock";
import { fmtDate, inr, istInput } from "@/lib/format";
import { seatsLeft } from "@/lib/classes";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";
import type { PaidClass } from "@/types";

export default function AdminClassesPage() {
  return (
    <Guard action="classes.admin" what="Manage classes">
      <Body />
    </Guard>
  );
}

function Body() {
  const { data: classes, isLoading } = useDemoQuery(["classes"], (s) => s.paidClasses);
  const enrolments = useDemo((s) => s.enrolments);
  const [editing, setEditing] = useState<PaidClass | "new" | null>(null);
  if (isLoading) return <PageSkeleton />;
  return (
    <>
      <PageHeader
        title="Manage classes"
        description="Create and edit paid classes. Payments land in Finance's class collections."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> New class
          </Button>
        }
      />
      <div className="grid gap-3">
        {classes.map((c) => {
          const taken = c.seats - seatsLeft(enrolments, c);
          return (
            <Card key={c.id} className="py-4">
              <CardContent className="flex flex-wrap items-center gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/classes/${c.id}`} className="font-semibold hover:underline">
                      {c.title}
                    </Link>
                    {c.clubId && <ClubChip clubId={c.clubId} />}
                    {!c.openToGuests && <ToneBadge tone="plum">Members only</ToneBadge>}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {c.instructor} · starts {fmtDate(c.startDate)} · {c.schedule}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold tabular-nums">{inr(c.fee)}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {taken}/{c.seats} enrolled
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                  <Pencil /> Edit
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {editing && <ClassDialog key={editing === "new" ? "new" : editing.id} cls={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ClassDialog({ cls, onClose }: { cls?: PaidClass; onClose: () => void }) {
  const save = useDemo((s) => s.saveClass);
  const clubs = useDemo((s) => s.clubs);
  const [f, setF] = useState({
    title: cls?.title ?? "",
    clubId: cls?.clubId ?? "none",
    instructor: cls?.instructor ?? "",
    instructorBio: cls?.instructorBio ?? "",
    schedule: cls?.schedule ?? "",
    startDate: cls ? istInput(cls.startDate).date : "2027-01-16",
    sessions: String(cls?.sessions ?? 6),
    fee: String(cls?.fee ?? 1500),
    seats: String(cls?.seats ?? 20),
    venue: cls?.venue ?? "",
    description: cls?.description ?? "",
    openToGuests: cls?.openToGuests ?? true,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = () => {
    if (!f.title.trim() || !f.instructor.trim() || !f.schedule.trim() || !f.venue.trim()) return toast.error("Fill in title, instructor, schedule and venue");
    if (!(Number(f.fee) > 0) || !(Number(f.seats) > 0)) return toast.error("Fee and seats must be above zero");
    save(
      {
        title: f.title.trim(),
        clubId: f.clubId === "none" ? undefined : f.clubId,
        instructor: f.instructor.trim(),
        instructorBio: f.instructorBio.trim(),
        schedule: f.schedule.trim(),
        startDate: ist(f.startDate, "10:00"),
        sessions: Number(f.sessions) || 1,
        fee: Math.round(Number(f.fee)),
        seats: Math.round(Number(f.seats)),
        venue: f.venue.trim(),
        description: f.description.trim(),
        openToGuests: f.openToGuests,
      },
      cls?.id,
    );
    toast.success(cls ? "Class updated" : "Class created", { description: f.title });
    onClose();
  };

  const field = (k: keyof typeof f, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div>
      <Label htmlFor={`f-${k}`} className="mb-1.5 block">
        {label}
      </Label>
      <Input id={`f-${k}`} value={f[k] as string} onChange={set(k)} {...props} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{cls ? `Edit ${cls.title}` : "New paid class"}</DialogTitle>
          <DialogDescription>Shown on the public Classes page straight away.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">{field("title", "Title", { placeholder: "e.g. Beatboxing 101" })}</div>
          <div>
            <Label className="mb-1.5 block">Club</Label>
            <FilterSelect label="Club" value={f.clubId} onChange={(v) => setF({ ...f, clubId: v })} options={[{ value: "none", label: "No club" }, ...clubs.map((c) => ({ value: c.id, label: c.name }))]} className="w-full" />
          </div>
          {field("instructor", "Instructor")}
          <div className="sm:col-span-2">{field("instructorBio", "Instructor bio")}</div>
          {field("schedule", "Schedule", { placeholder: "Sat & Sun, 10:00–11:30 AM" })}
          {field("startDate", "Start date", { type: "date" })}
          {field("venue", "Venue")}
          {field("sessions", "Sessions", { type: "number", min: 1 })}
          {field("fee", "Fee (₹)", { type: "number", min: 1 })}
          {field("seats", "Seats", { type: "number", min: 1 })}
          <div className="sm:col-span-2">
            <Label htmlFor="f-desc" className="mb-1.5 block">
              Description
            </Label>
            <Textarea id="f-desc" rows={3} value={f.description} onChange={set("description")} />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Switch checked={f.openToGuests} onCheckedChange={(v) => setF({ ...f, openToGuests: v })} /> Open to guests (parents, alumni, outsiders)
          </label>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{cls ? "Save changes" : "Create class"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
