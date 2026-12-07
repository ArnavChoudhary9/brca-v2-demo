"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CreditCard, Loader2, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { inr } from "@/lib/format";
import { useCurrentUser, useDemo } from "@/store";
import type { PaidClass } from "@/types";

/** Payment-gateway style sheet. Prototype only: nothing is charged. */
export function CheckoutDialog({ cls, open, onOpenChange }: { cls: PaidClass; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const user = useCurrentUser();
  const enrol = useDemo((s) => s.enrolInClass);
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [busy, setBusy] = useState(false);
  const [vpa, setVpa] = useState(`${user.name.split(" ")[0].toLowerCase()}@okhdfcbank`);

  const pay = () => {
    setBusy(true);
    setTimeout(() => {
      const receipt = enrol(cls.id, method);
      setBusy(false);
      if (!receipt) {
        toast.error("Couldn't enrol", { description: "The class may be full." });
        return;
      }
      onOpenChange(false);
      toast.success("Payment successful", { description: `${inr(cls.fee)} · ${cls.title}` });
      router.push(`/classes/success?receipt=${receipt}`);
    }, 1300);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="space-y-1 bg-primary px-5 py-4 text-left text-primary-foreground dark:bg-plum">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-amber font-serif text-xl font-bold text-plum">B</span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-base text-primary-foreground">BRCA, IIT Delhi</DialogTitle>
              <DialogDescription className="truncate text-xs text-primary-foreground/70">{cls.title}</DialogDescription>
            </div>
            <p className="font-serif text-2xl font-semibold tabular-nums">{inr(cls.fee)}</p>
          </div>
        </DialogHeader>

        <div className="space-y-4 p-5">
          <div className="rounded-md border border-dashed border-amber/60 bg-amber/10 px-3 py-2 text-xs">
            <strong>Demo checkout.</strong> No real payment is made; the details below are test values.
          </div>
          <p className="text-xs text-muted-foreground">
            Paying as <span className="font-medium text-foreground">{user.name}</span> · {user.email}
          </p>
          <Tabs value={method} onValueChange={(v) => setMethod(v as "upi" | "card")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="upi">
                <Smartphone /> UPI
              </TabsTrigger>
              <TabsTrigger value="card">
                <CreditCard /> Card
              </TabsTrigger>
            </TabsList>
            <TabsContent value="upi" className="space-y-2 pt-3">
              <Label htmlFor="vpa">UPI ID</Label>
              <Input id="vpa" value={vpa} onChange={(e) => setVpa(e.target.value)} />
              <p className="text-xs text-muted-foreground">You&apos;d approve the request in your UPI app.</p>
            </TabsContent>
            <TabsContent value="card" className="space-y-2 pt-3">
              <Label htmlFor="card">Card number</Label>
              <Input id="card" value="4111 1111 1111 1111" readOnly className="font-mono" />
              <div className="grid grid-cols-2 gap-2">
                <Input value="12 / 30" readOnly aria-label="Expiry" className="font-mono" />
                <Input value="•••" readOnly aria-label="CVV" className="font-mono" />
              </div>
            </TabsContent>
          </Tabs>
          <Button className="h-11 w-full text-base" onClick={pay} disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="animate-spin" /> Processing…
              </>
            ) : (
              <>
                <Lock /> Pay {inr(cls.fee)}
              </>
            )}
          </Button>
          <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3" /> Secured by the payment gateway · money goes to BRCA&apos;s class account, never to bills
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
