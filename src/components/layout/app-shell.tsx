"use client";

import { TopBar } from "./top-bar";
import { NavList } from "./nav-list";
import { PageSkeleton } from "@/components/shared/skeletons";
import { useCurrentUser, useHydrated } from "@/store";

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
      <footer className="border-t px-4 py-4 text-center text-xs text-muted-foreground">
        Board for Recreation and Creative Activities, IIT Delhi · <span className="font-medium">Clickable prototype</span>: all data is mock and stays in your browser.
      </footer>
    </div>
  );
}
