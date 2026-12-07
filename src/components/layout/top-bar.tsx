"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Menu, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ROUTES, isActive } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useCurrentUser, useHydrated, useUnreadCount } from "@/store";
import { Logo } from "./logo";
import { NavList } from "./nav-list";
import { RoleSwitcher } from "./role-switcher";
import { ThemeToggle } from "./theme-toggle";

const PUBLIC_LINKS = ["/competitions", "/standings", "/calendar", "/clubs", "/hostels", "/classes"];

export function TopBar() {
  const user = useCurrentUser();
  const hydrated = useHydrated();
  const unread = useUnreadCount();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const signedIn = hydrated && user.role !== "public";

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-5">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className={cn(signedIn ? "md:hidden" : "lg:hidden")} aria-label="Open menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 overflow-y-auto bg-sidebar p-0">
            <SheetHeader className="border-b p-4">
              <SheetTitle asChild>
                <div>
                  <Logo />
                </div>
              </SheetTitle>
              <SheetDescription className="sr-only">Site navigation</SheetDescription>
            </SheetHeader>
            <div className="p-3">
              <NavList onNavigate={() => setMenuOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>

        <Logo />

        {!signedIn && (
          <nav className="ml-4 hidden items-center gap-1 lg:flex">
            {PUBLIC_LINKS.map((href) => {
              const r = ROUTES.find((x) => x.pattern === href)!;
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                    isActive(href, pathname) && "bg-accent text-foreground",
                  )}
                >
                  {r.label === "Paid classes" ? "Classes" : r.label}
                </Link>
              );
            })}
          </nav>
        )}

        <form
          className="relative ml-auto hidden w-full max-w-xs md:block"
          onSubmit={(e) => {
            e.preventDefault();
            toast.info("Search is coming soon", { description: "Use Competitions filters for now." });
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search competitions, clubs, hostels…" className="h-9 rounded-full bg-card pl-9" />
        </form>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <ThemeToggle />
          {signedIn && (
            <Button variant="ghost" size="icon" asChild aria-label={`Notifications (${unread} unread)`}>
              <Link href="/notifications" className="relative">
                <Bell />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[10px] font-bold text-plum">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
            </Button>
          )}
          {hydrated && user.role === "public" && (
            <Button asChild size="sm" variant="outline" className="mr-1 hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
          )}
          <RoleSwitcher />
        </div>
      </div>
    </header>
  );
}
