"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL } from "@/lib/can";
import { useCurrentUser } from "@/store";

export function NoAccess({ what }: { what?: string }) {
  const user = useCurrentUser();
  const isPublic = user.role === "public";
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
        <Lock className="size-7" />
      </div>
      <h1 className="font-serif text-3xl font-semibold">You don&apos;t have access</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {what ? <>&ldquo;{what}&rdquo; </> : "This page "}
        {isPublic ? (
          <>needs you to sign in.</>
        ) : (
          <>
            isn&apos;t available to <strong>{ROLE_LABEL[user.role]}</strong>
            {user.name ? <> ({user.name})</> : null}.
          </>
        )}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        In this prototype, use the role switcher in the top bar to try another role.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {isPublic && (
          <Button asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={isPublic ? "/" : "/app"}>{isPublic ? "Back to home" : "Go to dashboard"}</Link>
        </Button>
      </div>
    </div>
  );
}
