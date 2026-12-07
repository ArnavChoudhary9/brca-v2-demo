"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ROLE_SHORT } from "@/lib/can";
import { DEMO_FLOWS, type DemoFlow } from "@/lib/demo-flows";
import { useDemo, PUBLIC_VISITOR } from "@/store";

const AREAS = ["All", ...Array.from(new Set(DEMO_FLOWS.map((f) => f.area)))] as const;

export default function DemoPage() {
  const [area, setArea] = useState<string>("All");
  const [confirmReset, setConfirmReset] = useState(false);
  const resetDemo = useDemo((s) => s.resetDemo);
  const flows = DEMO_FLOWS.filter((f) => area === "All" || f.area === area);

  return (
    <>
      <PageHeader
        eyebrow="Prototype guide"
        title="Demo flows"
        description="The 20 user journeys this prototype covers. Start sets the right person and opens step 1; switch people from the role menu (top right) as each flow says. Data is shared across roles and kept in this browser."
        actions={
          <Button variant="outline" onClick={() => setConfirmReset(true)}>
            <RotateCcw /> Reset demo data
          </Button>
        }
      />

      <div className="-mx-1 mb-5 max-w-full overflow-x-auto px-1">
        <Tabs value={area} onValueChange={setArea}>
          <TabsList>
            {AREAS.map((a) => (
              <TabsTrigger key={a} value={a}>
                {a}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {flows.map((f) => (
          <FlowCard key={f.no} flow={f} />
        ))}
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>Every change made in this browser is undone and all fixtures come back. Useful before running the flows again.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
              }}
            >
              Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FlowCard({ flow }: { flow: DemoFlow }) {
  const router = useRouter();
  const setCurrentUser = useDemo((s) => s.setCurrentUser);
  const starter = useDemo((s) => s.users.find((u) => u.id === flow.startUserId)) ?? PUBLIC_VISITOR;

  const start = () => {
    setCurrentUser(starter.id);
    toast(`Flow ${flow.no}: ${flow.title}`, { description: `Now viewing as ${starter.name} (${ROLE_SHORT[starter.role]})` });
    router.push(flow.startHref);
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary font-serif text-sm font-bold text-primary-foreground">{flow.no}</span>
          <span className="text-xs font-semibold tracking-wide text-bronze uppercase">{flow.area}</span>
        </div>
        <h2 className="font-serif text-xl leading-tight font-semibold">{flow.title}</h2>
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
          {flow.roles.map((r, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ArrowRight className="size-3" />}
              <span className="rounded bg-muted px-1.5 py-0.5">{r}</span>
            </span>
          ))}
        </p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ol className="flex-1 list-decimal space-y-1 pl-5 text-sm text-muted-foreground marker:text-bronze">
          {flow.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <UserAvatar name={starter.name} role={starter.role} className="size-6 text-[10px]" />
            <span className="truncate">Starts as {starter.role === "public" ? "a public visitor" : starter.name}</span>
          </span>
          <Button size="sm" onClick={start}>
            <Play /> Start
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
