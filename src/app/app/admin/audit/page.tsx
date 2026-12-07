"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Blocks, Lock, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { DateIST } from "@/components/shared/date-ist";
import { HashChip } from "@/components/shared/hash-chip";
import { EmptyState } from "@/components/shared/empty-state";
import { ToneBadge } from "@/components/shared/status-badge";
import { FilterSelect } from "@/components/public/filter-select";
import { ROLE_SHORT } from "@/lib/can";
import { useDemoQuery } from "@/lib/fakeApi";
import { useCurrentUser, useDemo } from "@/store";
import type { AuditEntry, Role } from "@/types";

export default function AuditPage() {
  return (
    <Guard action="audit.view" what="Audit log">
      <Body />
    </Guard>
  );
}

const PAGE = 40;

function Body() {
  const { data: entries, isLoading } = useDemoQuery(["audit"], (s) => s.auditEntries);
  const users = useDemo((s) => s.users);
  const blocks = useDemo((s) => s.logBlocks);
  const seal = useDemo((s) => s.sealBlock);
  const me = useCurrentUser();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [area, setArea] = useState("all");
  const [block, setBlock] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const name = (id: string) => users.find((u) => u.id === id)?.name ?? id;

  const areas = useMemo(() => [...new Set(entries.map((e) => e.action.split(".")[0]))].sort(), [entries]);
  const list = useMemo(() => {
    const needle = q.toLowerCase();
    return [...entries]
      .reverse()
      .filter((e) => role === "all" || e.role === role)
      .filter((e) => area === "all" || e.action.startsWith(area + "."))
      .filter((e) => block === "all" || e.blockNo === Number(block))
      .filter((e) => !needle || `${e.summary} ${e.action} ${e.resourceId} ${name(e.actorId)}`.toLowerCase().includes(needle));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, q, role, area, block, users]);
  const openBlock = blocks[blocks.length - 1];

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every action, who did it and what changed. Entries are append-only and sealed into hash-linked blocks."
        actions={
          <>
            {me.role === "admin" && (
              <Button
                variant="outline"
                onClick={() => {
                  seal();
                  toast.success(`Block #${openBlock.no} sealed`, { description: "Its hash will be anchored with the next OpenTimestamps batch." });
                }}
                disabled={openBlock.entryCount === 0}
              >
                <Lock /> Seal block #{openBlock.no} now
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/integrity">
                <ShieldCheck /> Integrity
              </Link>
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-2 lg:flex-row">
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search summary, actor, id" className="pl-9" />
        </div>
        <FilterSelect label="Role" value={role} onChange={setRole} options={[{ value: "all", label: "Any role" }, ...(["gsec", "dgsec", "fic", "finance", "admin", "club_secy", "hostel_secy", "member", "guest"] as Role[]).map((r) => ({ value: r, label: ROLE_SHORT[r] }))]} />
        <FilterSelect label="Area" value={area} onChange={setArea} options={[{ value: "all", label: "Any area" }, ...areas.map((a) => ({ value: a, label: a }))]} />
        <FilterSelect label="Block" value={block} onChange={setBlock} options={[{ value: "all", label: "Any block" }, ...blocks.map((b) => ({ value: String(b.no), label: `Block #${b.no}${b.sealedAt ? "" : " (open)"}` }))]} />
        <p className="text-sm text-muted-foreground lg:ml-auto lg:self-center">{list.length} entries</p>
      </div>

      {list.length === 0 ? (
        <EmptyState title="No entries match" />
      ) : (
        <Card className="py-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead className="min-w-64">Summary</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead className="text-right">Block</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.slice(0, limit).map((e) => (
                  <TableRow key={e.id} className="cursor-pointer" onClick={() => setOpen(e)}>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      <DateIST iso={e.at} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <p className="text-sm font-medium">{name(e.actorId)}</p>
                      <p className="text-[11px] text-muted-foreground">{ROLE_SHORT[e.role]}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{e.action}</TableCell>
                    <TableCell className="text-sm">{e.summary}</TableCell>
                    <TableCell className="max-w-48 text-xs">
                      {(e.before || e.after) && (
                        <span className="line-clamp-2">
                          {e.before && <span className="text-muted-foreground line-through">{e.before}</span>} {e.after && <span>{e.after}</span>}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <ToneBadge tone={blocks.find((b) => b.no === e.blockNo)?.sealedAt ? "grey" : "amber"}>#{e.blockNo}</ToneBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
      {list.length > limit && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
            Show more ({list.length - limit} left)
          </Button>
        </div>
      )}
      <EntryDialog entry={open} onClose={() => setOpen(null)} actor={open ? name(open.actorId) : ""} />
    </>
  );
}

function EntryDialog({ entry, onClose, actor }: { entry: AuditEntry | null; onClose: () => void; actor: string }) {
  const block = useDemo((s) => s.logBlocks.find((b) => b.no === entry?.blockNo));
  if (!entry) return null;
  const rows: [string, React.ReactNode][] = [
    ["When", <DateIST key="w" iso={entry.at} />],
    ["Actor", `${actor} (${ROLE_SHORT[entry.role]})`],
    ["Action", <span key="a" className="font-mono text-xs">{entry.action}</span>],
    ["Resource", <span key="r" className="font-mono text-xs">{entry.resourceType}/{entry.resourceId}</span>],
    ["Before", entry.before ?? "—"],
    ["After", entry.after ?? "—"],
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{entry.summary}</DialogTitle>
          <DialogDescription className="font-mono text-xs">{entry.id}</DialogDescription>
        </DialogHeader>
        <dl className="divide-y text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[6rem_1fr] gap-3 py-1.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="min-w-0 break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <Blocks className="size-4" /> Log block #{entry.blockNo} {block?.sealedAt ? "(sealed)" : "(open)"}
          </p>
          {block?.sealedAt ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <HashChip hash={block.merkleRoot} label="Merkle" />
              <HashChip hash={block.hash} label="Hash" />
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">This entry will be covered when the block is sealed.</p>
          )}
          <Button asChild size="sm" className="mt-3">
            <Link href={`/integrity?block=${entry.blockNo}&entry=${entry.id}`}>
              Open block in Integrity <ArrowRight />
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
