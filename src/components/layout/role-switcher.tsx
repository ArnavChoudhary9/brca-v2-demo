"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, Check, LogOut, PlayCircle, RotateCcw, LogIn } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ROLE_SHORT } from "@/lib/can";
import { useCurrentUser, useDemo, useHydrated, PUBLIC_VISITOR } from "@/store";
import type { Role, User } from "@/types";

const GROUPS: { label: string; roles: Role[] }[] = [
  { label: "Leadership", roles: ["gsec", "dgsec", "fic"] },
  { label: "Finance", roles: ["finance"] },
  { label: "Admin", roles: ["admin"] },
  { label: "Club secretaries", roles: ["club_secy"] },
  { label: "Hostel cultural secretaries", roles: ["hostel_secy"] },
  { label: "IITD members", roles: ["member"] },
  { label: "Guests (Google)", roles: ["guest"] },
];

/** "Name · Role · Club/Hostel" */
export function useScopeLabel() {
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  return (u: User) => {
    if (u.role === "club_secy") return clubs.find((c) => c.id === u.clubId)?.short;
    if (u.role === "hostel_secy") return hostels.find((h) => h.id === u.hostelId)?.name;
    if (u.role === "finance") return u.title?.match(/\((A|B)\)/)?.[0];
    return undefined;
  };
}

export function RoleSwitcher() {
  const hydrated = useHydrated();
  const user = useCurrentUser();
  const users = useDemo((s) => s.users);
  const setCurrentUser = useDemo((s) => s.setCurrentUser);
  const resetDemo = useDemo((s) => s.resetDemo);
  const scope = useScopeLabel();
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const router = useRouter();
  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  if (!hydrated) return <Skeleton className="h-9 w-40 rounded-full" />;

  const pick = (u: User) => {
    setCurrentUser(u.id);
    setOpen(false);
    toast(`Now viewing as ${u.name}`, {
      description: [ROLE_SHORT[u.role], scope(u)].filter(Boolean).join(" · "),
    });
  };

  const line = (u: User) => [u.name, ROLE_SHORT[u.role], scope(u)].filter(Boolean).join(" · ");

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-10 items-center gap-2 rounded-full border bg-card py-1 pr-2.5 pl-1 text-left shadow-xs transition-colors hover:bg-accent"
            aria-label="Switch role"
          >
            <UserAvatar name={user.name} role={user.role} />
            <span className="hidden max-w-44 min-w-0 leading-tight sm:block">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {[ROLE_SHORT[user.role], scope(user)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <ChevronsUpDown className="size-3.5 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(92vw,22rem)] p-0">
          <div className="border-b bg-accent/50 px-3 py-2 text-[11px] text-muted-foreground">
            <span className="font-semibold text-foreground">Demo role switcher.</span> Pick who you are; no login needed.
          </div>
          <Command>
            <CommandInput placeholder="Search people, roles, clubs…" />
            <CommandList className="max-h-[min(60vh,26rem)]">
              <CommandEmpty>No one found.</CommandEmpty>
              <CommandGroup heading="Not signed in">
                <CommandItem value="Public visitor" onSelect={() => pick(PUBLIC_VISITOR)}>
                  <UserAvatar name="Public" role="public" className="size-6 text-[10px]" />
                  <span className="flex-1">Public visitor</span>
                  {user.role === "public" && <Check className="size-4" />}
                </CommandItem>
              </CommandGroup>
              {GROUPS.map((g) => (
                <CommandGroup key={g.label} heading={g.label}>
                  {users
                    .filter((u) => g.roles.includes(u.role))
                    .map((u) => (
                      <CommandItem key={u.id} value={`${line(u)} ${u.kerberos ?? ""}`} onSelect={() => pick(u)}>
                        <UserAvatar name={u.name} role={u.role} className="size-6 text-[10px]" />
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium">{u.name}</span>
                          <span className="text-muted-foreground"> · {[ROLE_SHORT[u.role], scope(u)].filter(Boolean).join(" · ")}</span>
                        </span>
                        {user.id === u.id && <Check className="size-4" />}
                      </CommandItem>
                    ))}
                </CommandGroup>
              ))}
              <CommandSeparator />
              <CommandGroup heading="Demo">
                <CommandItem value="demo flows" onSelect={() => go("/demo")}>
                  <PlayCircle /> Demo flows
                </CommandItem>
                <CommandItem value="sign in page" onSelect={() => go("/login")}>
                  <LogIn /> Sign-in page
                </CommandItem>
                {user.role !== "public" && (
                  <CommandItem value="sign out" onSelect={() => pick(PUBLIC_VISITOR)}>
                    <LogOut /> Sign out
                  </CommandItem>
                )}
                <CommandItem
                  value="reset demo data"
                  className="text-destructive data-[selected=true]:text-destructive"
                  onSelect={() => {
                    setOpen(false);
                    setConfirmReset(true);
                  }}
                >
                  <RotateCcw /> Reset demo data
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              Everything done in this browser (approvals, bills, borrows, notes…) is discarded and the original
              fixtures are restored.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
              }}
            >
              <RotateCcw /> Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
