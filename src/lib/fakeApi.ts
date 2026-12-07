"use client";

// Fake API layer. The demo store is the source of truth; TanStack Query adds a 200–400 ms
// "network" delay the first time a page asks for a resource, so loading skeletons show.
// When the real FastAPI arrives, swap `useDemoQuery` for real fetchers with the same keys.

import { useQuery } from "@tanstack/react-query";
import { useDemo, type DemoState } from "@/store";

export function fakeDelay(): Promise<void> {
  const ms = 200 + Math.floor(Math.random() * 200);
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Read from the demo store behind a fake network delay.
 * `data` is live (re-renders on store changes); `isLoading` is true only on first load of `key`.
 */
export function useDemoQuery<T>(key: readonly unknown[], selector: (s: DemoState) => T) {
  const q = useQuery({
    queryKey: ["demo", ...key],
    queryFn: async () => {
      await fakeDelay();
      return true;
    },
    staleTime: Infinity,
  });
  const data = useDemo(selector);
  return { data, isLoading: q.isPending };
}
