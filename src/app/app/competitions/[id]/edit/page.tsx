"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { EmptyState } from "@/components/shared/empty-state";
import { CompForm } from "@/components/workspace/comp-form";
import { Button } from "@/components/ui/button";
import { subCompId } from "@/lib/workflow";
import { useDemo } from "@/store";

export default function EditCompetitionPage() {
  const { id } = useParams<{ id: string }>();
  const comp = useDemo((s) => s.competitions.find((c) => c.id === id));
  const pending = useDemo((s) => s.submissions.find((x) => x.status === "pending" && subCompId(x) === id));
  if (!comp) return <Missing what="Competition" href="/app/competitions" back="my competitions" />;
  const editable = ["draft", "scheduled"].includes(comp.status);
  return (
    <Guard action="comp.manage" resource={{ clubId: comp.clubId }} what="Edit competition">
      <Link href="/app/competitions" className="text-sm text-muted-foreground hover:underline">
        ← My competitions
      </Link>
      <PageHeader className="mt-2" eyebrow={comp.status === "draft" ? "Draft" : `Version ${comp.version}`} title={`Edit: ${comp.name}`} description="Your edit is sent for approval. The public page keeps the current details until then." />
      {pending ? (
        <EmptyState
          title="Waiting for approval"
          description={`“${pending.title}” is with GSec/DGSec. Withdraw it from My submissions to make further changes.`}
          action={
            <Button asChild variant="outline">
              <Link href="/app/submissions">My submissions</Link>
            </Button>
          }
        />
      ) : !editable ? (
        <EmptyState title="This competition can't be edited" description={`It is ${comp.status.replace("_", " ")}. Corrections after Final are made by GSec.`} />
      ) : (
        <CompForm key={comp.id + comp.version} clubId={comp.clubId} comp={comp} />
      )}
    </Guard>
  );
}
