"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MessagesSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { E2EBadge, MemberPicker } from "@/components/rooms/member-picker";
import { roomAccess } from "@/lib/collab";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";
import type { Room } from "@/types";

export default function RoomsPage() {
  return (
    <Guard action="rooms.use" what="Issue rooms">
      <Body />
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const { data: rooms, isLoading } = useDemoQuery(["rooms"], (s) => s.rooms);
  const [tab, setTab] = useState<"open" | "closed">("open");
  const [creating, setCreating] = useState(false);
  if (isLoading) return <PageSkeleton />;

  const visible = rooms.filter((r) => roomAccess(user, r) !== "none");
  const rows = visible.filter((r) => r.status === tab);
  const count = (st: Room["status"]) => visible.filter((r) => r.status === st).length;

  return (
    <>
      <PageHeader
        title="Issue rooms"
        description="Private, end-to-end encrypted rooms to sort out a problem with exactly the people who need to be in it."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Open a room
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "open" | "closed")}>
          <TabsList>
            <TabsTrigger value="open">Open ({count("open")})</TabsTrigger>
            <TabsTrigger value="closed">Closed ({count("closed")})</TabsTrigger>
          </TabsList>
        </Tabs>
        <E2EBadge />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={MessagesSquare} title={tab === "open" ? "No open rooms" : "No closed rooms"} description="Rooms you're a member of appear here." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <RoomCard key={r.id} room={r} />
          ))}
        </div>
      )}
      <NewRoomDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function RoomCard({ room }: { room: Room }) {
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const last = useDemo((s) => s.roomMessages.filter((m) => m.roomId === room.id).at(-1));
  const lastAuthor = users.find((u) => u.id === last?.authorId);
  const access = roomAccess(user, room);
  return (
    <Link href={`/app/rooms/${room.id}`} className="group">
      <Card className="h-full transition-shadow group-hover:shadow-md">
        <CardContent className="space-y-3 pt-5">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold">{room.title}</p>
            <StatusBadge status={room.status} />
          </div>
          {last && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {access === "member" ? (
                <>
                  {lastAuthor ? <span className="font-medium text-foreground">{lastAuthor.name.split(" ")[0]}: </span> : null}
                  {last.text}
                </>
              ) : (
                <span className="italic">Messages are encrypted. Join the room to read them.</span>
              )}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="flex -space-x-2">
              {room.memberIds.slice(0, 5).map((id) => {
                const u = users.find((x) => x.id === id);
                return u ? <UserAvatar key={id} name={u.name} role={u.role} className="size-7 ring-2 ring-card" /> : null;
              })}
              {room.memberIds.length > 5 && <span className="flex size-7 items-center justify-center rounded-full bg-muted text-[10px] ring-2 ring-card">+{room.memberIds.length - 5}</span>}
            </div>
            <span className="text-xs text-muted-foreground">
              {access === "can_join" && (
                <ToneBadge tone="plum" className="mr-2">
                  Not a member
                </ToneBadge>
              )}
              <DateIST iso={last?.at ?? room.createdAt} mode="relative" />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function NewRoomDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const user = useCurrentUser();
  const openRoom = useDemo((s) => s.openRoom);
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const [first, setFirst] = useState("");

  const submit = () => {
    if (title.trim().length < 4) return toast.error("Give the room a short title");
    if (!members.length) return toast.error("Add at least one person");
    const id = openRoom(title.trim(), members, first);
    toast.success("Room opened", { description: `${members.length} member${members.length === 1 ? "" : "s"} notified.` });
    onOpenChange(false);
    setTitle("");
    setMembers([]);
    setFirst("");
    router.push(`/app/rooms/${id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Open an issue room</DialogTitle>
          <DialogDescription>Only the people you add can read the messages.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="room-title">What&apos;s the issue?</Label>
            <Input id="room-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Venue clash for Dance comp" />
          </div>
          <div className="space-y-1.5">
            <Label>Members</Label>
            <MemberPicker value={members} onChange={setMembers} exclude={[user.id]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="room-first">First message (optional)</Label>
            <Textarea id="room-first" value={first} onChange={(e) => setFirst(e.target.value)} rows={3} placeholder="Explain what happened and what you need." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Open room</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
