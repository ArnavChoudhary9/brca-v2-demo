"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Anchor, Blocks, CircleCheck, CircleX, Link2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/skeletons";
import { HashChip } from "@/components/shared/hash-chip";
import { DateIST } from "@/components/shared/date-ist";
import { ToneBadge } from "@/components/shared/status-badge";
import { verifyChain, merkleOf, leafOf, type BlockCheck } from "@/lib/integrity";
import { verifySnapshotChain } from "@/lib/workflow";
import { fakeSha256 } from "@/lib/hash";
import { useDemoQuery } from "@/lib/fakeApi";
import { cn } from "@/lib/utils";
import { useDemo } from "@/store";

export default function IntegrityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Body />
    </Suspense>
  );
}

function Body() {
  const params = useSearchParams();
  const focus = Number(params.get("block")) || null;
  const entryId = params.get("entry");
  const { data: blocks, isLoading } = useDemoQuery(["logBlocks"], (s) => s.logBlocks);
  const entries = useDemo((s) => s.auditEntries);
  const snapshots = useDemo((s) => s.snapshots);
  const [results, setResults] = useState<BlockCheck[] | null>(null);
  const [step, setStep] = useState(-1);
  const sealed = blocks.filter((b) => b.sealedAt);
  const latest = sealed[sealed.length - 1];
  const lastAnchored = [...sealed].reverse().find((b) => b.anchoredAt);
  const entry = entryId ? entries.find((e) => e.id === entryId) : undefined;

  useEffect(() => {
    if (!focus || isLoading) return;
    document.getElementById(`block-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus, isLoading]);

  const verify = () => {
    const out = verifyChain(blocks, entries);
    setResults(null);
    setStep(0);
    out.forEach((_, i) =>
      setTimeout(() => {
        setStep(i + 1);
        if (i === out.length - 1) setResults(out);
      }, 180 * (i + 1)),
    );
  };
  const running = step >= 0 && !results;
  const chainOk = results?.every((r) => r.ok);
  const snapsOk = useMemo(() => verifySnapshotChain(snapshots), [snapshots]);

  if (isLoading) return <PageSkeleton />;

  return (
    <>
      <PageHeader
        title="Audit integrity"
        description="Every action in the portal is logged. Entries are sealed into blocks; each block's hash covers the one before it, so editing any past entry breaks the chain. Block hashes are anchored to Bitcoin."
      />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center">
            <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-full", chainOk === false ? "bg-red-100 text-red-700" : results ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" : "bg-accent text-accent-foreground")}>
              {running ? <Loader2 className="size-7 animate-spin" /> : chainOk === false ? <CircleX className="size-7" /> : <ShieldCheck className="size-7" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-2xl font-semibold">
                {running ? `Checking block ${Math.min(step + 1, blocks.length)} of ${blocks.length}…` : results ? (chainOk ? "Verified ✓" : "Chain broken") : "Check the chain yourself"}
              </p>
              <p className="text-sm text-muted-foreground">
                {results
                  ? chainOk
                    ? `All ${sealed.length} sealed blocks re-hash to the stored values and link to each other. ${snapsOk ? "Standings snapshots also verify." : ""}`
                    : "One or more blocks don't match their entries."
                  : "Recomputes every Merkle root and block hash in your browser from the logged entries."}
              </p>
            </div>
            <Button onClick={verify} disabled={running} size="lg">
              <ShieldCheck /> Verify
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 pt-5 text-sm">
            <ToneBadge tone="amber">
              <Anchor /> Anchored to Bitcoin via OpenTimestamps
            </ToneBadge>
            {lastAnchored?.anchoredAt && (
              <p>
                Last anchor: block #{lastAnchored.no}, <DateIST iso={lastAnchored.anchoredAt} mode="relative" />
              </p>
            )}
            {latest && <HashChip hash={latest.hash} label={`Latest #${latest.no}`} />}
          </CardContent>
        </Card>
      </div>

      {entry && <Inclusion entryId={entry.id} />}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Blocks className="size-4" /> Log blocks
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {[...blocks].reverse().map((b) => {
              const r = results?.find((x) => x.no === b.no);
              const checking = running && step === b.no - 1;
              return (
                <li key={b.no} id={`block-${b.no}`} className={cn("scroll-mt-24 rounded-lg border p-3 transition-colors", focus === b.no && "border-primary bg-primary/5 ring-1 ring-primary")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-semibold">Block #{b.no}</span>
                    {b.sealedAt ? <ToneBadge tone="grey">Sealed</ToneBadge> : <ToneBadge tone="amber">Open · collecting entries</ToneBadge>}
                    {b.anchoredAt && (
                      <ToneBadge tone="amber">
                        <Anchor /> Anchored
                      </ToneBadge>
                    )}
                    <span className="text-xs text-muted-foreground">{b.entryCount} entries</span>
                    <span className="ml-auto">
                      {checking && <Loader2 className="size-4 animate-spin" />}
                      {r && (r.ok ? <CircleCheck className="size-5 text-emerald-600" aria-label="verified" /> : <CircleX className="size-5 text-destructive" aria-label="failed" />)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                    {b.sealedAt ? (
                      <>
                        <span>
                          Sealed <DateIST iso={b.sealedAt} />
                        </span>
                        <HashChip hash={b.merkleRoot} label="Merkle" />
                        <HashChip hash={b.hash} label="Hash" />
                      </>
                    ) : (
                      <span>Sealed every few hours; the next seal will include these entries.</span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Link2 className="size-3" /> prev
                      <HashChip hash={b.prevHash} n={8} />
                    </span>
                  </div>
                  {r && !r.ok && <p className="mt-2 text-xs text-destructive">{r.problems.join(" · ")}</p>}
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>
    </>
  );
}

/** Shows that one entry's leaf is part of its block's Merkle root. */
function Inclusion({ entryId }: { entryId: string }) {
  const entries = useDemo((s) => s.auditEntries);
  const blocks = useDemo((s) => s.logBlocks);
  const entry = entries.find((e) => e.id === entryId)!;
  const block = blocks.find((b) => b.no === entry.blockNo);
  const inBlock = entries.filter((e) => e.blockNo === entry.blockNo);
  const included = !!block?.sealedAt && merkleOf(inBlock) === block.merkleRoot;
  return (
    <Card className="mb-6 border-primary/40">
      <CardHeader>
        <CardTitle>Entry {entry.id}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          <span className="font-mono text-xs">{entry.action}</span> · <DateIST iso={entry.at} />
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <HashChip hash={fakeSha256(leafOf(entry))} label="Leaf" />
          <span className="text-muted-foreground">in block #{entry.blockNo}</span>
        </div>
        {block?.sealedAt ? (
          <p className={cn("flex items-center gap-1.5 font-medium", included ? "text-emerald-700 dark:text-emerald-300" : "text-destructive")}>
            {included ? <CircleCheck className="size-4" /> : <CircleX className="size-4" />}
            {included ? `Included in block #${block.no}'s Merkle root` : "Not found in the block's Merkle root"}
          </p>
        ) : (
          <p className="text-muted-foreground">This entry is in the open block. It will be covered once the block is sealed.</p>
        )}
      </CardContent>
    </Card>
  );
}
