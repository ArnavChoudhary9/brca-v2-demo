"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { UserAvatar } from "@/components/shared/user-avatar";
import { useScopeLabel } from "@/components/layout/role-switcher";
import { ROLE_SHORT, can } from "@/lib/can";
import { useDemo } from "@/store";
import type { ID } from "@/types";

/** Multi-select of people who can use issue rooms (secys, leadership, admins, finance). */
export function MemberPicker({ value, onChange, exclude = [] }: { value: ID[]; onChange: (ids: ID[]) => void; exclude?: ID[] }) {
  const users = useDemo((s) => s.users);
  const scope = useScopeLabel();
  const [open, setOpen] = useState(false);
  const people = users.filter((u) => can(u, "rooms.use") && !exclude.includes(u.id));
  const toggle = (id: ID) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((id) => {
            const u = users.find((x) => x.id === id);
            if (!u) return null;
            return (
              <li key={id} className="flex items-center gap-1.5 rounded-full border bg-card py-0.5 pr-1 pl-0.5 text-xs">
                <UserAvatar name={u.name} role={u.role} className="size-5 text-[9px]" />
                {u.name}
                <button type="button" onClick={() => toggle(id)} aria-label={`Remove ${u.name}`} className="rounded-full p-0.5 hover:bg-accent">
                  <X className="size-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-full justify-between font-normal">
            {value.length ? `${value.length} selected` : "Pick secretaries, GSec, DGSec, admins…"}
            <ChevronsUpDown className="size-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search people…" />
            <CommandList>
              <CommandEmpty>No one found.</CommandEmpty>
              <CommandGroup>
                {people.map((u) => (
                  <CommandItem key={u.id} value={`${u.name} ${u.title ?? ""} ${ROLE_SHORT[u.role]}`} onSelect={() => toggle(u.id)}>
                    <UserAvatar name={u.name} role={u.role} className="size-6 text-[10px]" />
                    <span className="min-w-0 flex-1 truncate">
                      {u.name}{" "}
                      <span className="text-muted-foreground">
                        · {[ROLE_SHORT[u.role], scope(u)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {value.includes(u.id) && <Check className="size-4" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function E2EBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
      🔒 End-to-end encrypted
    </span>
  );
}
