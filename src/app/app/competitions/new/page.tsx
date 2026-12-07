"use client";

import Link from "next/link";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { CompForm } from "@/components/workspace/comp-form";
import { useCurrentUser, useDemo } from "@/store";

export default function NewCompetitionPage() {
  const user = useCurrentUser();
  const club = useDemo((s) => s.clubs.find((c) => c.id === user.clubId));
  return (
    <Guard action="comp.manage" resource={{ clubId: user.clubId }} what="New competition">
      <Link href="/app/competitions" className="text-sm text-muted-foreground hover:underline">
        ← My competitions
      </Link>
      <PageHeader className="mt-2" eyebrow={club?.name} title="New competition" description="Saved as a draft that only you can see. Once GSec or DGSec approves it, it appears on the public calendar." />
      {user.clubId && <CompForm clubId={user.clubId} />}
    </Guard>
  );
}
