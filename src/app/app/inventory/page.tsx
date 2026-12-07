"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { toast } from "sonner";
import { HandHelping, Package, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { FilterSelect } from "@/components/public/filter-select";
import { ItemDetail } from "@/components/inventory/item-detail";
import { BorrowCard } from "@/components/inventory/borrow-card";
import { ConditionBadge, useHolderLabel } from "@/components/inventory/bits";
import { can } from "@/lib/can";
import { DAY } from "@/lib/clock";
import { istInput } from "@/lib/format";
import { holderOf, isActiveBorrow, isOverdue, sameHolder } from "@/lib/inventory";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo, useNow } from "@/store";
import type { InventoryItem } from "@/types";

type Tab = "mine" | "browse" | "in" | "out";
const TABS: Tab[] = ["mine", "browse", "in", "out"];

export default function InventoryPage() {
  return (
    <Guard action="inventory.borrow" what="Inventory">
      <Suspense fallback={<PageSkeleton />}>
        <Body />
      </Suspense>
    </Guard>
  );
}

function Body() {
  const user = useCurrentUser();
  const now = useNow();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: inventory, isLoading } = useDemoQuery(["inventory"], (s) => s.inventory);
  const requests = useDemo((s) => s.borrowRequests);
  const label = useHolderLabel();
  const me = holderOf(user)!;
  const tab = (TABS.includes(params.get("tab") as Tab) ? params.get("tab") : "mine") as Tab;
  const setTab = (t: Tab) => router.replace(`${pathname}?tab=${t}`, { scroll: false });
  const [open, setOpen] = useState<string | null>(null);
  const [borrow, setBorrow] = useState<InventoryItem | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");

  const mine = inventory.filter((i) => sameHolder(i.holder, me) && i.status !== "written_off");
  const reqIn = requests.filter((b) => sameHolder(b.lender, me));
  const reqOut = requests.filter((b) => sameHolder(b.borrower, me));
  const categories = useMemo(() => [...new Set(inventory.map((i) => i.category))].sort(), [inventory]);
  const browse = inventory.filter(
    (i) => !sameHolder(i.holder, me) && i.status !== "written_off" && (cat === "all" || i.category === cat) && (!q || `${i.name} ${i.category} ${i.tagId}`.toLowerCase().includes(q.toLowerCase())),
  );
  const pendingIn = reqIn.filter((b) => b.status === "requested" || b.status === "approved").length;
  const openItem = inventory.find((i) => i.id === open);
  const ownsOpen = openItem && sameHolder(openItem.holder, me);

  if (isLoading) return <PageSkeleton />;
  const sortReq = (a: { status: string; requestedAt: string }, b: { status: string; requestedAt: string }) =>
    Number(!isActiveBorrow(a as never)) - Number(!isActiveBorrow(b as never)) || b.requestedAt.localeCompare(a.requestedAt);

  return (
    <>
      <PageHeader eyebrow={label(me)} title="Inventory" description="Items your club or hostel holds, things you can borrow, and requests in both directions." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="mb-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="mine">Our items ({mine.length})</TabsTrigger>
          <TabsTrigger value="browse">Borrow something</TabsTrigger>
          <TabsTrigger value="in">Requests to us {pendingIn > 0 && `(${pendingIn})`}</TabsTrigger>
          <TabsTrigger value="out">Our requests ({reqOut.filter(isActiveBorrow).length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "mine" &&
        (mine.length === 0 ? (
          <EmptyState icon={Package} title="You don't hold any items" description="Borrow from the store or another club instead." />
        ) : (
          <ItemList items={mine} onOpen={setOpen} showHolder={false} />
        ))}

      {tab === "browse" && (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items, e.g. keyboard" className="pl-8" aria-label="Search items" />
            </div>
            <FilterSelect label="Category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c, label: c }))]} />
          </div>
          {browse.length === 0 ? (
            <EmptyState icon={Search} title="No matching items" />
          ) : (
            <ItemList items={browse} onOpen={setOpen} action={(i) => (i.status === "available" ? <Button size="sm" variant="outline" onClick={() => setBorrow(i)}><HandHelping /> Request</Button> : <StatusBadge status={i.status} />)} />
          )}
        </>
      )}

      {tab === "in" &&
        (reqIn.length === 0 ? (
          <EmptyState title="No requests for your items" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {[...reqIn].sort(sortReq).map((b) => (
              <BorrowCard key={b.id} b={b} lender onOpenItem={setOpen} />
            ))}
          </div>
        ))}

      {tab === "out" &&
        (reqOut.length === 0 ? (
          <EmptyState title="You haven't borrowed anything" action={<Button variant="outline" onClick={() => setTab("browse")}>Find something to borrow</Button>} />
        ) : (
          <>
            {reqOut.some((b) => isOverdue(b, now)) && (
              <p className="mb-3 rounded-lg border border-red-300/60 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">Something you borrowed is overdue. Please return it or ask the holder for more time.</p>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              {[...reqOut].sort(sortReq).map((b) => (
                <BorrowCard key={b.id} b={b} onOpenItem={setOpen} />
              ))}
            </div>
          </>
        ))}

      <Sheet open={!!openItem} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {openItem && (
            <>
              <SheetHeader className="border-b">
                <SheetTitle className="font-serif text-2xl">{openItem.name}</SheetTitle>
                <SheetDescription>{label(openItem.holder)}</SheetDescription>
              </SheetHeader>
              <div className="p-4">
                <ItemDetail item={openItem} perms={{ condition: !!ownsOpen, writeoff: !!ownsOpen && can(user, "writeoff.request") }} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <BorrowDialog item={borrow} onClose={() => setBorrow(null)} onDone={() => setTab("out")} />
    </>
  );
}

function ItemList({ items, onOpen, action, showHolder = true }: { items: InventoryItem[]; onOpen: (id: string) => void; action?: (i: InventoryItem) => React.ReactNode; showHolder?: boolean }) {
  const label = useHolderLabel();
  return (
    <Card className="py-0">
      <CardContent className="px-0">
        <ul className="divide-y">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 p-3 sm:px-4">
              <button type="button" onClick={() => onOpen(i.id)} className="min-w-0 flex-1 text-left">
                <p className="truncate font-medium hover:underline">{i.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {i.category} · {showHolder ? `${label(i.holder)} · ` : ""}
                  {i.place} · <span className="font-mono">{i.tagId}</span>
                </p>
              </button>
              <span className="hidden sm:inline-flex">
                <ConditionBadge c={i.condition} />
              </span>
              {action ? action(i) : <StatusBadge status={i.status} />}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function BorrowDialog({ item, onClose, onDone }: { item: InventoryItem | null; onClose: () => void; onDone: () => void }) {
  const now = useNow();
  const request = useDemo((s) => s.requestBorrow);
  const label = useHolderLabel();
  const [purpose, setPurpose] = useState("");
  const [due, setDue] = useState(istInput(new Date(now + 7 * DAY).toISOString()).date);
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Borrow {item?.name}</DialogTitle>
          <DialogDescription>{item && `${label(item.holder)} will be asked to approve. Its condition is noted at handover and on return.`}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="purpose" className="mb-1.5 block">
              What for?
            </Label>
            <Textarea id="purpose" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. Hostel night rehearsal" />
          </div>
          <div>
            <Label htmlFor="due" className="mb-1.5 block">
              Return by
            </Label>
            <Input id="due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-48" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!item || purpose.trim().length < 3 || !due) return toast.error("Say what it's for and when you'll return it");
              request(item.id, purpose.trim(), new Date(`${due}T18:00:00+05:30`).toISOString());
              toast.success("Request sent", { description: `${label(item.holder)} has been notified.` });
              setPurpose("");
              onClose();
              onDone();
            }}
          >
            <HandHelping /> Send request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
