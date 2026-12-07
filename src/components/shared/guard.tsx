"use client";

import { can, type Action, type Resource } from "@/lib/can";
import { useCurrentUser } from "@/store";
import { NoAccess } from "./no-access";

/** Route guard: renders NoAccess unless the current user passes `can(action, resource)`. */
export function Guard({
  action,
  resource,
  what,
  children,
}: {
  action?: Action;
  resource?: Resource;
  what?: string;
  children: React.ReactNode;
}) {
  const user = useCurrentUser();
  if (action && !can(user, action, resource)) return <NoAccess what={what} />;
  return <>{children}</>;
}

/** Inline helper: render children only when allowed. */
export function Can({ action, resource, children, fallback = null }: { action: Action; resource?: Resource; children: React.ReactNode; fallback?: React.ReactNode }) {
  const user = useCurrentUser();
  return <>{can(user, action, resource) ? children : fallback}</>;
}
