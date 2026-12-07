"use client";

import Link from "next/link";
import { TopBar } from "./top-bar";
import { ROUTES } from "@/lib/routes";
import { NavList } from "./nav-list";
import { PageSkeleton } from "@/components/shared/skeletons";
import { useCurrentUser, useHydrated } from "@/store";

const EXPLORE = ROUTES.filter((r) => r.section === "explore" && r.nav);

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const user = useCurrentUser();
  const signedIn = hydrated && user.role !== "public";

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <div className="flex flex-1">
        {signedIn && (
          <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 overflow-y-auto border-r bg-sidebar px-3 py-5 md:block">
            <NavList />
          </aside>
        )}
        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {hydrated ? children : <PageSkeleton />}
        </main>
      </div>
      <footer className="border-t px-4 py-5 text-center text-xs text-muted-foreground">
        <nav aria-label="Explore" className="mb-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
          {EXPLORE.map((r) => (
            <Link key={r.pattern} href={r.pattern} className="hover:text-foreground hover:underline">
              {r.label}
            </Link>
          ))}
        </nav>
        Board for Recreation and Creative Activities, IIT Delhi · <span className="font-medium">Clickable prototype</span>: all data is mock and stays in your browser.
      </footer>
    </div>
  );
}
