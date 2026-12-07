"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CircleCheck, Lock, LogIn, Send, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { Missing } from "@/components/shared/missing";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { NoAccess } from "@/components/shared/no-access";
import { E2EBadge, MemberPicker } from "@/components/rooms/member-picker";
import { useScopeLabel } from "@/components/layout/role-switcher";
import { ROLE_SHORT } from "@/lib/can";
import { canCloseRoom, roomAccess } from "@/lib/collab";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useShallow } from "zustand/react/shallow";
import { useCurrentUser, useDemo } from "@/store";
import type { Room } from "@/types";

export default function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const { data: room, isLoading } = useDemoQuery(["room", id], (s) => s.rooms.find((r) => r.id === id));
  return (
    <Guard action="rooms.use" what="Issue room">
      {isLoading ? <PageSkeleton /> : !room ? <Missing what="Room" href="/app/rooms" back="issue rooms" /> : <Body room={room} />}
    </Guard>
  );
}

function Body({ room }: { room: Room }) {
  const user = useCurrentUser();
  const access = roomAccess(user, room);
  const users = useDemo((s) => s.users);
  const joinRoom = useDemo((s) => s.joinRoom);
  const [adding, setAdding] = useState(false);
  const [closing, setClosing] = useState(false);
  if (access === "none") return <NoAccess what="this issue room (members only)" />;

  const closer = users.find((u) => u.id === room.closedBy);

  return (
    <>
      <Link href="/app/rooms" className="text-sm text-muted-foreground hover:underline">
        ← Issue rooms
      </Link>
      <PageHeader
        className="mt-2"
        title={room.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={room.status} />
            <E2EBadge />
            <span>
              Opened <DateIST iso={room.createdAt} mode="date" />
            </span>
          </span>
        }
        actions={
          access === "member" && room.status === "open" ? (
            <>
              <Button variant="outline" onClick={() => setAdding(true)}>
                <UserPlus /> Add member
              </Button>
              {canCloseRoom(user, room) && (
                <Button onClick={() => setClosing(true)}>
                  <CircleCheck /> Close room
                </Button>
              )}
            </>
          ) : null
        }
      />

      {room.status === "closed" && (
        <div className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <p className="font-semibold">Closed{closer ? ` by ${closer.name}` : ""}{room.closedAt && <> · <DateIST iso={room.closedAt} /></>}</p>
          <p className="mt-1 text-muted-foreground">Resolution: {room.resolution}</p>
          <p className="mt-2 text-xs text-muted-foreground">This room is read-only now.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        {access === "member" ? (
          <Chat room={room} />
        ) : (
          <Card className="flex min-h-80 flex-col items-center justify-center gap-3 p-8 text-center">
            <Lock className="size-8 text-muted-foreground" />
            <p className="font-semibold">You aren&apos;t a member of this room</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Messages are end-to-end encrypted for members only. As {ROLE_SHORT[user.role]} you can join; everyone in the room will see that you did.
            </p>
            {room.status === "open" && (
              <Button
                onClick={() => {
                  joinRoom(room.id);
                  toast.success("You joined the room");
                }}
              >
                <LogIn /> Join room
              </Button>
            )}
          </Card>
        )}
        <Members room={room} />
      </div>

      <AddMembersDialog room={room} open={adding} onOpenChange={setAdding} />
      <CloseDialog room={room} open={closing} onOpenChange={setClosing} />
    </>
  );
}

function Chat({ room }: { room: Room }) {
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const messages = useDemo(useShallow((s) => s.roomMessages.filter((m) => m.roomId === room.id)));
  const post = useDemo((s) => s.postRoomMessage);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  const send = () => {
    if (!text.trim()) return;
    post(room.id, text);
    setText("");
  };

  return (
    <Card className="flex min-h-[28rem] flex-col p-0">
      <div className="max-h-[60vh] flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m) => {
          if (m.authorId === "system")
            return (
              <p key={m.id} className="mx-auto max-w-md text-center text-xs text-muted-foreground">
                {m.text} · <DateIST iso={m.at} mode="relative" />
              </p>
            );
          const a = users.find((u) => u.id === m.authorId);
          const mine = m.authorId === user.id;
          return (
            <div key={m.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
              {a && <UserAvatar name={a.name} role={a.role} className="mt-5 size-7 text-[10px]" />}
              <div className={cn("max-w-[80%]", mine && "text-right")}>
                <p className="mb-0.5 text-[11px] text-muted-foreground">
                  {mine ? "You" : a?.name} · <DateIST iso={m.at} mode="relative" />
                </p>
                <p className={cn("inline-block rounded-2xl px-3 py-2 text-left text-sm whitespace-pre-wrap", mine ? "rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm bg-muted")}>{m.text}</p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {room.status === "open" ? (
        <form
          className="flex items-end gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Write a message (Enter to send)"
            className="min-h-10 resize-none"
          />
          <Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}>
            <Send />
          </Button>
        </form>
      ) : (
        <p className="border-t p-3 text-center text-xs text-muted-foreground">Closed rooms are read-only.</p>
      )}
    </Card>
  );
}

function Members({ room }: { room: Room }) {
  const users = useDemo((s) => s.users);
  const scope = useScopeLabel();
  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="text-base">Members ({room.memberIds.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2.5">
          {room.memberIds.map((id) => {
            const u = users.find((x) => x.id === id);
            if (!u) return null;
            return (
              <li key={id} className="flex items-center gap-2.5">
                <UserAvatar name={u.name} role={u.role} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {u.name}
                    {id === room.createdBy && <span className="ml-1 text-xs font-normal text-muted-foreground">(opened)</span>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{[ROLE_SHORT[u.role], scope(u)].filter(Boolean).join(" · ")}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function AddMembersDialog({ room, open, onOpenChange }: { room: Room; open: boolean; onOpenChange: (o: boolean) => void }) {
  const add = useDemo((s) => s.addRoomMembers);
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add members</DialogTitle>
          <DialogDescription>New members can read the whole history. Any mix of secretaries, GSec, DGSec and admins.</DialogDescription>
        </DialogHeader>
        <MemberPicker value={picked} onChange={setPicked} exclude={room.memberIds} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!picked.length}
            onClick={() => {
              add(room.id, picked);
              toast.success(`Added ${picked.length} member${picked.length === 1 ? "" : "s"}`);
              setPicked([]);
              onOpenChange(false);
            }}
          >
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CloseDialog({ room, open, onOpenChange }: { room: Room; open: boolean; onOpenChange: (o: boolean) => void }) {
  const close = useDemo((s) => s.closeRoom);
  const [resolution, setResolution] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close room</DialogTitle>
          <DialogDescription>Record how the issue was resolved. Members are notified and the room becomes read-only.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="resolution">Resolution</Label>
          <Textarea id="resolution" value={resolution} onChange={(e) => setResolution(e.target.value)} rows={3} placeholder="e.g. Quiz prelims moved to LHC 108; Street Dance keeps SAC Lawns." />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={resolution.trim().length < 5}
            onClick={() => {
              close(room.id, resolution);
              toast.success("Room closed", { description: "Members were notified." });
              onOpenChange(false);
            }}
          >
            Close room
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
