"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, ClipboardCheck, HandHelping, Hourglass, PackageCheck, PackagePlus, Printer, Trash2, Undo2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateIST } from "@/components/shared/date-ist";
import { StatusBadge, ToneBadge } from "@/components/shared/status-badge";
import { FilterSelect } from "@/components/public/filter-select";
import { inr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";
import type { Condition, Holder, InventoryItem, ItemEvent } from "@/types";
import { QrTag } from "./qr";
import { BorrowStatus, ConditionBadge, ConditionSelect, useHolderLabel } from "./bits";

const EVENT: Record<ItemEvent["type"], [React.ElementType, string]> = {
  created: [PackagePlus, "bg-muted text-muted-foreground"],
  moved: [ArrowRightLeft, "bg-primary/10 text-primary"],
  condition: [Wrench, "bg-amber/30 text-bronze"],
  borrowed: [HandHelping, "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200"],
  returned: [Undo2, "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"],
  stock_check: [ClipboardCheck, "bg-muted text-muted-foreground"],
  write_off: [Trash2, "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200"],
};

export interface ItemPerms {
  move?: boolean;
  condition?: boolean;
  writeoff?: boolean;
}

/** Photo-less item card: QR tag, facts, actions and the full history timeline. */
export function ItemDetail({ item, perms }: { item: InventoryItem; perms: ItemPerms }) {
  const users = useDemo((s) => s.users);
  const label = useHolderLabel();
  const loan = useDemo((s) => s.borrowRequests.find((b) => b.itemId === item.id && ["requested", "approved", "handed_over"].includes(b.status)));
  const pendingWriteoff = useDemo((s) => s.submissions.find((x) => x.data.kind === "writeoff" && x.data.itemId === item.id && x.status === "pending"));
  const [dialog, setDialog] = useState<null | "move" | "condition" | "writeoff">(null);
  const done = item.status === "written_off";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex flex-col items-center gap-1.5">
          <QrTag value={item.tagId} />
          <button type="button" onClick={() => toast.info("Label sent to the printer", { description: `${item.tagId} · ${item.name}` })} className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground">
            <Printer className="size-3" /> {item.tagId}
          </button>
        </div>
        <dl className="grid flex-1 grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd className="mt-0.5 flex flex-wrap gap-1">
              <StatusBadge status={item.status} />
              <ConditionBadge c={item.condition} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Category</dt>
            <dd className="font-medium">{item.category}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Holder</dt>
            <dd className="font-medium">{label(item.holder)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Place</dt>
            <dd className="font-medium">{item.place}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Book value</dt>
            <dd className="font-medium tabular-nums">{inr(item.value)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Acquired</dt>
            <dd className="font-medium">
              <DateIST iso={item.acquiredAt} mode="date" />
            </dd>
          </div>
        </dl>
      </div>

      {loan && (
        <div className="rounded-lg border bg-muted/30 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <BorrowStatus b={loan} />
            <span className="font-medium">{label(loan.borrower)}</span>
            <span className="text-muted-foreground">· “{loan.purpose}”</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Due <DateIST iso={loan.dueAt} mode="date" />
          </p>
        </div>
      )}

      {pendingWriteoff && (
        <ToneBadge tone="amber">
          <Hourglass /> Write-off waiting for GSec / DGSec
        </ToneBadge>
      )}

      {!done && (perms.move || perms.condition || perms.writeoff) && (
        <div className="flex flex-wrap gap-2">
          {perms.move && (
            <Button variant="outline" size="sm" onClick={() => setDialog("move")} disabled={item.status === "on_loan"}>
              <ArrowRightLeft /> Move / transfer
            </Button>
          )}
          {perms.condition && (
            <Button variant="outline" size="sm" onClick={() => setDialog("condition")}>
              <Wrench /> Change condition
            </Button>
          )}
          {perms.writeoff && !pendingWriteoff && (
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDialog("writeoff")}>
              <Trash2 /> Request write-off
            </Button>
          )}
        </div>
      )}

      <section>
        <h3 className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">History</h3>
        <ol className="space-y-3">
          {[...item.history].reverse().map((e, i, arr) => {
            const [I, cls] = EVENT[e.type];
            return (
              <li key={e.id} className="relative flex gap-3">
                {i < arr.length - 1 && <span className="absolute top-7 left-3 h-[calc(100%-12px)] w-px bg-border" />}
                <span className={cn("relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full", cls)}>
                  <I className="size-3.5" />
                </span>
                <div className="min-w-0 text-sm">
                  <p>{e.note}</p>
                  <p className="text-xs text-muted-foreground">
                    {users.find((u) => u.id === e.byUserId)?.name ?? "System"} · <DateIST iso={e.at} />
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <MoveDialog item={item} open={dialog === "move"} onClose={() => setDialog(null)} />
      <ConditionDialog item={item} open={dialog === "condition"} onClose={() => setDialog(null)} />
      <WriteoffDialog item={item} open={dialog === "writeoff"} onClose={() => setDialog(null)} />
    </div>
  );
}

function MoveDialog({ item, open, onClose }: { item: InventoryItem; open: boolean; onClose: () => void }) {
  const move = useDemo((s) => s.moveItem);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  const key = (h: Holder) => (h.type === "store" ? "store" : `${h.type}:${h.id}`);
  const [holder, setHolder] = useState(key(item.holder));
  const [place, setPlace] = useState(item.place);
  const [note, setNote] = useState("");
  const options = [{ value: "store", label: "BRCA Store" }, ...clubs.map((c) => ({ value: `club:${c.id}`, label: c.name })), ...hostels.map((h) => ({ value: `hostel:${h.id}`, label: h.name }))];
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move or transfer</DialogTitle>
          <DialogDescription>Change who holds {item.name} and where it lives. The move is recorded in its history.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="mb-1.5 block">Holder</Label>
            <FilterSelect label="Holder" value={holder} onChange={setHolder} options={options} className="w-full" />
          </div>
          <div>
            <Label htmlFor="place" className="mb-1.5 block">
              Place
            </Label>
            <Input id="place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. SAC Room 204, Shelf B" />
          </div>
          <div>
            <Label htmlFor="mnote" className="mb-1.5 block">
              Note (optional)
            </Label>
            <Input id="mnote" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!place.trim()) return toast.error("Add a place");
              const [type, id] = holder.split(":");
              move(item.id, type === "store" ? { type: "store" } : { type: type as Holder["type"], id }, place.trim(), note.trim());
              toast.success("Item moved", { description: place.trim() });
              onClose();
            }}
          >
            <PackageCheck /> Save move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConditionDialog({ item, open, onClose }: { item: InventoryItem; open: boolean; onClose: () => void }) {
  const set = useDemo((s) => s.setCondition);
  const [c, setC] = useState<Condition>(item.condition);
  const [note, setNote] = useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change condition</DialogTitle>
          <DialogDescription>In the real portal you&apos;d attach a photo too.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <ConditionSelect value={c} onChange={setC} />
          <Textarea rows={2} placeholder="What changed? e.g. Two keys sticking" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={c === item.condition}
            onClick={() => {
              set(item.id, c, note.trim());
              toast.success("Condition updated");
              onClose();
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WriteoffDialog({ item, open, onClose }: { item: InventoryItem; open: boolean; onClose: () => void }) {
  const request = useDemo((s) => s.requestWriteoff);
  const [reason, setReason] = useState(item.status === "missing" ? "Not found during the semester stock check." : "");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request write-off</DialogTitle>
          <DialogDescription>
            Removes {item.name} ({inr(item.value)}) from the register once GSec or DGSec approves.
          </DialogDescription>
        </DialogHeader>
        <Textarea rows={3} placeholder="Why should it be written off?" value={reason} onChange={(e) => setReason(e.target.value)} />
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (reason.trim().length < 10) return toast.error("Give a reason (at least 10 characters)");
              request(item.id, reason.trim());
              toast.success("Write-off requested", { description: "GSec and DGSec have been asked to approve it." });
              onClose();
            }}
          >
            Send for approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
