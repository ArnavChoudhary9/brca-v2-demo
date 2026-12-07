"use client";

import Link from "next/link";
import { notFound, usePathname } from "next/navigation";
import { Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { matchRoute } from "@/lib/routes";
import { Guard } from "./guard";
import { Icon } from "./icon";
import { PageHeader } from "./page-header";

/** Placeholder for sitemap pages that later phases will build. Still enforces the route's permission. */
export function ComingSoon() {
  const pathname = usePathname();
  const route = matchRoute(pathname);
  if (!route) notFound();

  return (
    <Guard action={route.action} what={route.label}>
      <PageHeader eyebrow={`Phase ${route.phase}`} title={route.label} description={route.description} />
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <div className="relative">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Icon name={route.icon} className="size-6" />
            </div>
            <Hammer className="absolute -right-2 -bottom-2 size-5 rounded-full bg-amber p-0.5 text-plum" />
          </div>
          <h2 className="text-lg font-semibold">This page is coming in phase {route.phase}</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            The route, navigation and access rules are already in place. You can see this page, so your current role is
            allowed here.
          </p>
          <code className="rounded bg-muted px-2 py-0.5 text-xs">{pathname}</code>
          <Button asChild variant="outline" className="mt-2">
            <Link href="/">Back to home</Link>
          </Button>
        </CardContent>
      </Card>
    </Guard>
  );
}
