"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FilterSelect } from "@/components/public/filter-select";
import { ImpactPreview } from "@/components/approvals/impact-preview";
import { previewImpact } from "@/lib/workflow";
import { useDemo } from "@/store";
import type { Competition, ResultEntry, Submission } from "@/types";

const POS = [
  { value: "1", label: "1st" },
  { value: "2", label: "2nd" },
  { value: "3", label: "3rd" },
  { value: "4", label: "4th" },
  { value: "0", label: "Participation" },
];

/** GSec edits a final result in place; only hostels that took part are listed. */
export function CorrectionDialog({ comp, onClose }: { comp: Competition; onClose: () => void }) {
  const result = useDemo((s) => s.results[comp.id]);
  const hostels = useDemo((s) => s.hostels);
  const clubs = useDemo((s) => s.clubs);
  const competitions = useDemo((s) => s.competitions);
  const results = useDemo((s) => s.results);
  const share = useDemo((s) => s.config.shareTable);
  const correct = useDemo((s) => s.correctResult);
  const positions = comp.scoringMethod === "positions";
  const [rows, setRows] = useState<Record<string, string>>(() =>
    Object.fromEntries((result?.entries ?? []).map((e) => [e.hostelId, positions ? String(e.position ?? 0) : String((e.score100 ?? 0) / 100)])),
  );
  const [reason, setReason] = useState("");

  const entries: ResultEntry[] = Object.entries(rows).map(([hostelId, v]) => (positions ? { hostelId, position: Number(v) } : { hostelId, score100: Math.round(Number(v || 0) * 100) }));
  const changed = JSON.stringify(entries) !== JSON.stringify(result?.entries.map((e) => (positions ? { hostelId: e.hostelId, position: e.position ?? 0 } : { hostelId: e.hostelId, score100: e.score100 ?? 0 })));
  const fake = { id: "preview", kind: "correction", data: { kind: "correction", compId: comp.id, entries, reason } } as Submission;
  const impact = changed ? previewImpact({ competitions, results }, fake, { clubIds: clubs.map((c) => c.id), hostelIds: hostels.map((h) => h.id), share }) : null;

  const save = () => {
    if (!changed) return toast.error("Change at least one result");
    if (reason.trim().length < 10) return toast.error("Give a reason of at least 10 characters");
    if (correct(comp.id, entries, reason.trim())) {
      toast.success(`${comp.name} corrected`, { description: `Version ${(result?.version ?? 1) + 1} · new standings snapshot recorded` });
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Correct {comp.name}</DialogTitle>
          <DialogDescription>
            Version {result?.version ?? 1} is final. Saving creates version {(result?.version ?? 1) + 1}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <ul className="divide-y rounded-lg border">
            {Object.keys(rows).map((h) => (
              <li key={h} className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-2 px-3 py-1.5 text-sm">
                <span className="truncate">{hostels.find((x) => x.id === h)?.name}</span>
                {positions ? (
                  <FilterSelect label={`${h} position`} value={rows[h]} onChange={(v) => setRows({ ...rows, [h]: v })} options={POS} className="w-full" />
                ) : (
                  <Input type="number" step={0.25} min={0} value={rows[h]} onChange={(e) => setRows({ ...rows, [h]: e.target.value })} aria-label={`${h} score`} />
                )}
              </li>
            ))}
          </ul>
          <div className="min-w-0 space-y-3">
            <ImpactPreview lines={impact?.lines ?? []} title="Effect on the BRCA Trophy" empty="Change a result to preview the standings." />
            <div>
              <Label htmlFor="corr-reason" className="mb-1.5 block">
                Reason (shown publicly)
              </Label>
              <Textarea id="corr-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Judge's sheet for Kumaon was mis-added; corrected total 82.5" />
              <p className="mt-1 text-xs text-muted-foreground">{reason.trim().length}/10 characters minimum</p>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save correction</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
