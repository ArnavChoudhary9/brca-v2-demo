"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronsUpDown, Globe, Lock, NotebookPen, Pencil, Pin, PinOff, Plus, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { Markdown } from "@/components/shared/markdown";
import { ToneBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ROLE_SHORT, can } from "@/lib/can";
import { canSeeNote, isPrivate } from "@/lib/collab";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useCurrentUser, useDemo } from "@/store";
import type { NoteInput } from "@/store/collab";
import type { Note, Role } from "@/types";

type Filter = "all" | "mine" | "shared" | "pinned";
const SHARE_ROLES: { role: Role; label: string }[] = [
  { role: "club_secy", label: "All club secretaries" },
  { role: "hostel_secy", label: "All hostel secretaries" },
  { role: "gsec", label: "GSec" },
  { role: "dgsec", label: "DGSec" },
  { role: "fic", label: "FIC" },
  { role: "admin", label: "Admins" },
  { role: "finance", label: "Finance" },
];

export default function NotesPage() {
  return (
    <Guard action="notes.use" what="Notes">
      <Suspense fallback={<PageSkeleton />}>
        <Body />
      </Suspense>
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: all, isLoading } = useDemoQuery(["notes"], (s) => s.notes);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<"new" | string | null>(null);

  const selectedId = params.get("note");
  const select = (id: string | null) => {
    setEditing(null);
    router.replace(id ? `${pathname}?note=${id}` : pathname, { scroll: false });
  };

  const visible = useMemo(() => all.filter((n) => canSeeNote(user, n)), [all, user]);
  const rows = visible
    .filter((n) => (filter === "mine" ? n.authorId === user.id : filter === "shared" ? n.authorId !== user.id : filter === "pinned" ? n.pinned : true))
    .filter((n) => !q || `${n.title} ${n.tags.join(" ")} ${n.body}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const selected = visible.find((n) => n.id === selectedId);

  if (isLoading) return <PageSkeleton />;

  const showDetail = editing !== null || !!selected;

  return (
    <>
      <PageHeader
        title="Notes"
        description="Private by default. Share with people, whole clubs or roles."
        actions={
          <Button
            onClick={() => {
              router.replace(pathname, { scroll: false });
              setEditing("new");
            }}
          >
            <Plus /> New note
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className={cn("space-y-3", showDetail && "hidden lg:block")}>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes and tags" className="pl-9" />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList className="w-full">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="mine">Mine</TabsTrigger>
              <TabsTrigger value="shared">Shared</TabsTrigger>
              <TabsTrigger value="pinned">Pinned</TabsTrigger>
            </TabsList>
          </Tabs>
          {rows.length === 0 ? (
            <EmptyState icon={NotebookPen} title="No notes here" description={filter === "shared" ? "Nobody has shared a note with you yet." : "Write one with New note."} />
          ) : (
            <ul className="space-y-2">
              {rows.map((n) => (
                <NoteRow key={n.id} note={n} active={n.id === selectedId} onClick={() => select(n.id)} />
              ))}
            </ul>
          )}
        </div>

        <div className={cn(!showDetail && "hidden lg:block")}>
          {editing !== null ? (
            <NoteEditor
              key={editing}
              note={editing === "new" ? undefined : visible.find((n) => n.id === editing)}
              onDone={(id) => (id ? select(id) : setEditing(null))}
            />
          ) : selected ? (
            <NoteView note={selected} onEdit={() => setEditing(selected.id)} onBack={() => select(null)} onDeleted={() => select(null)} />
          ) : (
            <EmptyState icon={NotebookPen} title="Pick a note" description="Choose a note on the left, or write a new one." className="h-full min-h-72" />
          )}
        </div>
      </div>
    </>
  );
}

function NoteRow({ note, active, onClick }: { note: Note; active: boolean; onClick: () => void }) {
  const author = useDemo((s) => s.users.find((u) => u.id === note.authorId));
  const user = useCurrentUser();
  return (
    <li>
      <button
        onClick={onClick}
        className={cn("w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent/60", active && "border-primary/40 bg-accent")}
      >
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{note.title}</p>
          {note.pinned && <Pin className="size-3.5 shrink-0 fill-amber text-amber" aria-label="Pinned" />}
          {isPrivate(note) ? <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="Private" /> : <Users className="size-3.5 shrink-0 text-muted-foreground" aria-label="Shared" />}
        </div>
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{note.body.replace(/[#*|>\-[\]]/g, "").slice(0, 140)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>{note.authorId === user.id ? "You" : author?.name}</span>·<DateIST iso={note.updatedAt} mode="relative" />
          {note.tags.map((t) => (
            <span key={t} className="rounded bg-muted px-1.5 py-px">
              #{t}
            </span>
          ))}
        </div>
      </button>
    </li>
  );
}

function ShareSummary({ note }: { note: Note }) {
  const users = useDemo((s) => s.users);
  const clubs = useDemo((s) => s.clubs);
  if (isPrivate(note))
    return (
      <ToneBadge tone="grey">
        <Lock /> Private
      </ToneBadge>
    );
  const parts = [
    ...note.share.roles.map((r) => SHARE_ROLES.find((x) => x.role === r)?.label ?? ROLE_SHORT[r]),
    ...note.share.clubIds.map((c) => `${clubs.find((x) => x.id === c)?.short ?? c} club`),
    ...note.share.userIds.map((u) => users.find((x) => x.id === u)?.name ?? u),
  ];
  return (
    <ToneBadge tone="blue">
      <Globe /> Shared with {parts.join(", ")}
    </ToneBadge>
  );
}

function NoteView({ note, onEdit, onBack, onDeleted }: { note: Note; onEdit: () => void; onBack: () => void; onDeleted: () => void }) {
  const user = useCurrentUser();
  const author = useDemo((s) => s.users.find((u) => u.id === note.authorId));
  const togglePin = useDemo((s) => s.togglePin);
  const deleteNote = useDemo((s) => s.deleteNote);
  const mine = note.authorId === user.id;
  return (
    <Card>
      <CardHeader className="gap-3">
        <button onClick={onBack} className="text-left text-sm text-muted-foreground hover:underline lg:hidden">
          ← All notes
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl font-semibold">{note.title}</h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              {author && <UserAvatar name={author.name} role={author.role} className="size-5 text-[9px]" />}
              {mine ? "You" : author?.name} · updated <DateIST iso={note.updatedAt} />
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => togglePin(note.id)}>
              {note.pinned ? <PinOff /> : <Pin />} {note.pinned ? "Unpin" : "Pin"}
            </Button>
            {mine && (
              <>
                <Button size="sm" variant="outline" onClick={onEdit}>
                  <Pencil /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete note"
                  onClick={() => {
                    deleteNote(note.id);
                    toast.success("Note deleted");
                    onDeleted();
                  }}
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ShareSummary note={note} />
          {note.tags.map((t) => (
            <span key={t} className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              #{t}
            </span>
          ))}
        </div>
      </CardHeader>
      <CardContent className="border-t pt-5">
        <Markdown>{note.body}</Markdown>
      </CardContent>
    </Card>
  );
}

function NoteEditor({ note, onDone }: { note?: Note; onDone: (id: string | null) => void }) {
  const saveNote = useDemo((s) => s.saveNote);
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [tags, setTags] = useState(note?.tags.join(", ") ?? "");
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [share, setShare] = useState<Note["share"]>(note?.share ?? { userIds: [], clubIds: [], roles: [] });
  const [mode, setMode] = useState<"write" | "preview">("write");

  const save = () => {
    if (!title.trim()) return toast.error("Give the note a title");
    const input: NoteInput = {
      title: title.trim(),
      body,
      pinned,
      share,
      tags: tags
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean),
    };
    const id = saveNote(input, note?.id);
    const shared = share.userIds.length + share.clubIds.length + share.roles.length;
    toast.success(note ? "Note updated" : "Note saved", { description: shared ? "People it's shared with were notified." : "Only you can see it." });
    onDone(id);
  };

  return (
    <Card>
      <CardHeader>
        <h2 className="font-serif text-xl font-semibold">{note ? "Edit note" : "New note"}</h2>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="note-title">Title</Label>
          <Input id="note-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. BRCA core meeting: 9 Dec" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="note-body">Body (Markdown)</Label>
            <Tabs value={mode} onValueChange={(v) => setMode(v as "write" | "preview")}>
              <TabsList className="h-8">
                <TabsTrigger value="write" className="text-xs">
                  Write
                </TabsTrigger>
                <TabsTrigger value="preview" className="text-xs">
                  Preview
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {mode === "write" ? (
            <Textarea id="note-body" value={body} onChange={(e) => setBody(e.target.value)} rows={12} className="font-mono text-sm" placeholder={"## Agenda\n- …"} />
          ) : (
            <div className="min-h-64 rounded-md border p-4">{body.trim() ? <Markdown>{body}</Markdown> : <p className="text-sm text-muted-foreground">Nothing to preview.</p>}</div>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="note-tags">Tags</Label>
            <Input id="note-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="meeting, core" />
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="accent-primary" />
            Pin to the top
          </label>
        </div>
        <SharePicker share={share} onChange={setShare} />
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <Button variant="ghost" onClick={() => onDone(note?.id ?? null)}>
            Cancel
          </Button>
          <Button onClick={save}>
            <Check /> Save note
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SharePicker({ share, onChange }: { share: Note["share"]; onChange: (s: Note["share"]) => void }) {
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const clubs = useDemo((s) => s.clubs);
  const [open, setOpen] = useState(false);
  const people = users.filter((u) => u.id !== user.id && can(u, "notes.use"));
  const toggle = <K extends keyof Note["share"]>(key: K, v: Note["share"][K][number]) => {
    const arr = share[key] as string[];
    onChange({ ...share, [key]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] });
  };
  const priv = !share.userIds.length && !share.clubIds.length && !share.roles.length;

  return (
    <fieldset className="space-y-3 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">Sharing</legend>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {priv ? (
          <>
            <Lock className="size-3.5" /> Private: only you can see this note.
          </>
        ) : (
          <>
            <Users className="size-3.5" /> Everyone picked below can read it. Only you can edit.
          </>
        )}
      </p>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">Roles</p>
        <div className="flex flex-wrap gap-1.5">
          {SHARE_ROLES.map((r) => (
            <Chip key={r.role} on={share.roles.includes(r.role)} onClick={() => toggle("roles", r.role)}>
              {r.label}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">Clubs (their secretaries)</p>
        <div className="flex flex-wrap gap-1.5">
          {clubs.map((c) => (
            <Chip key={c.id} on={share.clubIds.includes(c.id)} onClick={() => toggle("clubIds", c.id)}>
              {c.short}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground uppercase">People</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {share.userIds.map((id) => (
            <Chip key={id} on onClick={() => toggle("userIds", id)}>
              {users.find((u) => u.id === id)?.name} ×
            </Chip>
          ))}
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button size="sm" variant="outline" className="h-7 text-xs">
                Add person <ChevronsUpDown className="size-3" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-0" align="start">
              <Command>
                <CommandInput placeholder="Search people…" />
                <CommandList>
                  <CommandEmpty>No one found.</CommandEmpty>
                  <CommandGroup>
                    {people.map((u) => (
                      <CommandItem key={u.id} value={`${u.name} ${u.title ?? ""}`} onSelect={() => toggle("userIds", u.id)}>
                        <UserAvatar name={u.name} role={u.role} className="size-6 text-[10px]" />
                        <span className="min-w-0 flex-1 truncate">
                          {u.name} <span className="text-muted-foreground">· {ROLE_SHORT[u.role]}</span>
                        </span>
                        {share.userIds.includes(u.id) && <Check className="size-4" />}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </fieldset>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}
