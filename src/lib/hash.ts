// Deterministic fake hashes and seeded randomness.
// Nothing here is cryptographic: it only has to look like SHA-256 and be the same
// on the server and the client (no Math.random at module load).

/** 32-bit FNV-1a. */
function fnv1a(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 64-hex-char string that looks like a SHA-256 digest of `input`. */
export function fakeSha256(input: string): string {
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += fnv1a(`${i}:${input}`, 0x811c9dc5 ^ (i * 0x9e3779b9)).toString(16).padStart(8, "0");
  }
  return out;
}

export function shortHash(h: string, n = 10): string {
  return h.slice(0, n);
}

/** mulberry32 seeded PRNG: returns a function producing floats in [0, 1). */
export function seededRandom(seed: number | string): () => number {
  let a = typeof seed === "string" ? fnv1a(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic id from a seed string, e.g. "pay_Nf3kQ9xZ2aB1cD". */
export function fakeId(prefix: string, seed: string, len = 14): string {
  const rnd = seededRandom(seed);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < len; i++) s += chars[Math.floor(rnd() * chars.length)];
  return `${prefix}${s}`;
}

/** Fake 12-digit bank UTR from a seed. */
export function fakeUtr(seed: string): string {
  const rnd = seededRandom(`utr:${seed}`);
  let s = "";
  for (let i = 0; i < 12; i++) s += Math.floor(rnd() * 10);
  return s;
}
