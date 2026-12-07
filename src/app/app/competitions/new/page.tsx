"use client";

import Link from "next/link";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { CompForm } from "@/components/workspace/comp-form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { unresolvedReallocation } from "@/lib/workflow";
import { useCurrentUser, useDemo } from "@/store";

export default function NewCompetitionPage() {
  const user = useCurrentUser();
  const club = useDemo((s) => s.clubs.find((c) => c.id === user.clubId));
  const submissions = useDemo((s) => s.submissions);
  const competitions = useDemo((s) => s.competitions);
  const openSplit = user.clubId
    ? (submissions.find((x) => x.clubId === user.clubId && x.status === "pending" && (x.kind === "allocation" || x.kind === "reallocation")) ??
      unresolvedReallocation(submissions, competitions, user.clubId))
    : undefined;
  return (
    <Guard action="comp.manage" resource={{ clubId: user.clubId }} what="New competition">
      <Link href="/app/competitions" className="text-sm text-muted-foreground hover:underline">
        ← My competitions
      </Link>
      <PageHeader className="mt-2" eyebrow={club?.name} title="New competition" description="Saved as a draft that only you can see. Once GSec or DGSec approves it, it appears on the public calendar." />
      {openSplit ? (
        <EmptyState
          title="Finish the open points split first"
          description={`“${openSplit.title}” is still open. A new competition changes how the 100 points are split, so it has to wait until that is decided.`}
          action={
            <Button asChild variant="outline">
              <Link href={openSplit.status === "pending" ? "/app/submissions" : "/app/allocation"}>{openSplit.status === "pending" ? "My submissions" : "Open reallocation"}</Link>
            </Button>
          }
        />
      ) : (
        user.clubId && <CompForm clubId={user.clubId} />
      )}
    </Guard>
  );
}
