"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Info, KeyRound, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ROLE_SHORT } from "@/lib/can";
import { useDemo } from "@/store";
import type { User } from "@/types";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1S8.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const users = useDemo((s) => s.users);
  const setCurrentUser = useDemo((s) => s.setCurrentUser);
  const [mode, setMode] = useState<"choose" | "kerberos" | "google">("choose");
  const [q, setQ] = useState("");

  const signIn = (u: User, via: string) => {
    setCurrentUser(u.id);
    toast.success(`Signed in as ${u.name}`, { description: `${via} · ${ROLE_SHORT[u.role]}` });
    router.push(u.role === "guest" ? "/classes" : u.role === "member" ? "/me" : "/app");
  };

  const kerberosUsers = users.filter(
    (u) => u.kerberos && `${u.name} ${u.kerberos} ${u.title ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );
  const googleUsers = users.filter((u) => u.role === "guest");

  return (
    <div className="mx-auto max-w-md py-6 sm:py-12">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary font-serif text-3xl font-bold text-amber shadow-md dark:bg-plum">
          B
        </div>
        <h1 className="font-serif text-3xl font-semibold">Sign in to BRCA</h1>
        <p className="mt-1 text-sm text-muted-foreground">Board for Recreation and Creative Activities, IIT Delhi</p>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          {mode === "choose" && (
            <>
              <Button size="lg" className="h-12 w-full justify-start gap-3 text-base" onClick={() => setMode("kerberos")}>
                <KeyRound /> Sign in with IITD Kerberos
              </Button>
              <Button size="lg" variant="outline" className="h-12 w-full justify-start gap-3 text-base" onClick={() => setMode("google")}>
                <GoogleIcon /> Continue with Google
              </Button>
              <div className="flex gap-2.5 rounded-lg bg-muted/70 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0" />
                <p>
                  <strong className="text-foreground">Google = guest access.</strong> Parents, alumni and outsiders can
                  enrol in paid classes and download competition data. Students and office-bearers sign in with Kerberos
                  and can link Google later from their profile.
                </p>
              </div>
            </>
          )}

          {mode !== "choose" && (
            <>
              <button type="button" onClick={() => setMode("choose")} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" /> Back
              </button>
              <div className="rounded-lg border border-dashed border-amber/60 bg-amber/10 p-3 text-xs">
                <strong>Prototype:</strong> no real {mode === "kerberos" ? "Kerberos" : "Google"} login. Pick who you
                want to be.
              </div>
              {mode === "kerberos" && (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or Kerberos ID" className="pl-9" />
                </div>
              )}
              <ul className="max-h-96 divide-y overflow-y-auto rounded-lg border">
                {(mode === "kerberos" ? kerberosUsers : googleUsers).map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => signIn(u, mode === "kerberos" ? "Kerberos" : "Google")}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-accent"
                    >
                      <UserAvatar name={u.name} role={u.role} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{u.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {mode === "kerberos" ? u.kerberos : u.email} · {u.title ?? ROLE_SHORT[u.role]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
