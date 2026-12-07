// Re-derives the audit log's hash chain from the entries themselves (same recipe as the fixtures).
// Nothing is cryptographic, but the check is real: edit an entry and its block fails.

import type { AuditEntry, LogBlock } from "@/types";
import { fakeSha256 } from "./hash";

export const leafOf = (e: AuditEntry) => `${e.id}|${e.at}|${e.action}|${e.resourceId}`;
export const merkleOf = (entries: AuditEntry[]) => fakeSha256(entries.map(leafOf).join(","));
export const blockHash = (prevHash: string, merkleRoot: string, no: number) => fakeSha256(`${prevHash}${merkleRoot}${no}`);
export const GENESIS = "0".repeat(64);

export interface BlockCheck {
  no: number;
  ok: boolean;
  open: boolean;
  problems: string[];
}

export function verifyChain(blocks: LogBlock[], entries: AuditEntry[]): BlockCheck[] {
  let prev = GENESIS;
  return blocks.map((b) => {
    const problems: string[] = [];
    if (b.prevHash !== prev) problems.push("Previous-hash link is broken");
    if (b.sealedAt) {
      const mine = entries.filter((e) => e.blockNo === b.no);
      if (mine.length !== b.entryCount) problems.push(`Expected ${b.entryCount} entries, found ${mine.length}`);
      if (merkleOf(mine) !== b.merkleRoot) problems.push("Merkle root doesn't match the entries");
      if (blockHash(b.prevHash, b.merkleRoot, b.no) !== b.hash) problems.push("Block hash doesn't match");
      prev = b.hash;
    }
    return { no: b.no, ok: problems.length === 0, open: !b.sealedAt, problems };
  });
}
