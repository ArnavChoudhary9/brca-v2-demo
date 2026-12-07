"use client";

import { Copy, Hash } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function HashChip({ hash, label, n = 12, className }: { hash: string; label?: string; n?: number; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(hash).catch(() => {});
        toast.success("Hash copied", { description: hash });
      }}
      title={hash}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-muted",
        className,
      )}
    >
      <Hash className="size-3" />
      {label && <span className="font-sans font-medium">{label}</span>}
      {hash.slice(0, n)}…
      <Copy className="size-3 opacity-60" />
    </button>
  );
}
