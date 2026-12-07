"use client";

import { useMemo } from "react";
import { brcaStandings, clubStandings } from "@/lib/scoring";
import { useDemo } from "./index";

export function useBrcaStandings() {
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const clubs = useDemo((s) => s.clubs);
  const hostels = useDemo((s) => s.hostels);
  return useMemo(
    () => brcaStandings(clubs.map((c) => c.id), hostels.map((h) => h.id), competitions, results, share),
    [clubs, hostels, competitions, results, share],
  );
}

export function useClubStandings(clubId: string) {
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const hostels = useDemo((s) => s.hostels);
  return useMemo(
    () => clubStandings(clubId, hostels.map((h) => h.id), competitions, results, share),
    [clubId, hostels, competitions, results, share],
  );
}

export function useLatestSnapshot() {
  return useDemo((s) => s.snapshots[s.snapshots.length - 1]);
}
