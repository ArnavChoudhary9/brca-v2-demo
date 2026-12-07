import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./empty-state";

/** Designed "not found" state for a bad id on a detail page. */
export function Missing({ what, href, back }: { what: string; href: string; back: string }) {
  return (
    <EmptyState
      icon={SearchX}
      title={`${what} not found`}
      description={`This ${what.toLowerCase()} doesn't exist, or the link is out of date.`}
      action={
        <Button asChild variant="outline">
          <Link href={href}>Back to {back}</Link>
        </Button>
      }
      className="mt-8"
    />
  );
}
