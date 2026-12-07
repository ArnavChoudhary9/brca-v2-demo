"use client";

import { useState } from "react";
import { Fingerprint, KeyRound, ShieldAlert, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MFA_ROLES } from "@/lib/can";
import { useCurrentUser, useDemo } from "@/store";

export function PasskeyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const addPasskey = useDemo((s) => s.addPasskey);
  const [step, setStep] = useState<"intro" | "waiting" | "done">("intro");
  const [label, setLabel] = useState("This device");

  const start = () => {
    setStep("waiting");
    setTimeout(() => {
      addPasskey(label.trim() || "This device");
      setStep("done");
    }, 1400);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setTimeout(() => setStep("intro"), 200);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-bronze" /> Set up a passkey
          </DialogTitle>
          <DialogDescription>
            Passkeys use your device&apos;s fingerprint, face or screen lock. They can&apos;t be phished and are
            recommended for anyone who approves money or roles.
          </DialogDescription>
        </DialogHeader>

        {step === "intro" && (
          <div className="space-y-2">
            <Label htmlFor="pk-label">Name this passkey</Label>
            <Input id="pk-label" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
        )}
        {step === "waiting" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="relative">
              <Fingerprint className="size-14 text-primary" />
              <Loader2 className="absolute -right-2 -bottom-2 size-5 animate-spin text-amber" />
            </div>
            <p className="text-sm text-muted-foreground">Follow the prompt from your browser or device…</p>
          </div>
        )}
        {step === "done" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <Check className="size-7" />
            </div>
            <p className="font-medium">Passkey &ldquo;{label}&rdquo; added</p>
            <p className="text-sm text-muted-foreground">You&apos;ll be asked for it on sensitive actions.</p>
          </div>
        )}

        <DialogFooter>
          {step === "intro" && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Not now
              </Button>
              <Button onClick={start}>
                <Fingerprint /> Create passkey
              </Button>
            </>
          )}
          {step === "done" && <Button onClick={() => onOpenChange(false)}>Done</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** "MFA recommended" banner for Admin / Finance / GSec / DGSec / FIC without a passkey. */
export function MfaBanner() {
  const user = useCurrentUser();
  const [open, setOpen] = useState(false);
  const show = MFA_ROLES.includes(user.role) && user.mfa !== "passkey";
  // Keep the dialog mounted until it is closed, so the success step is visible.
  if (!show && !open) return null;
  return (
    <>
      {show && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber/40 bg-amber/10 p-4 sm:flex-row sm:items-center">
          <ShieldAlert className="size-5 shrink-0 text-bronze" />
          <div className="flex-1 text-sm">
            <p className="font-semibold">MFA recommended</p>
            <p className="text-muted-foreground">
              Your role can approve money, roles or audit changes. Add a passkey to protect your account
              {user.mfa === "totp" ? " (you currently use an authenticator app)." : "."}
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <KeyRound /> Set up passkey
          </Button>
        </div>
      )}
      <PasskeyDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
