import type { Wallet } from "./levelRewards";
export interface ChestChallenge {
  receipt: string;
  kind: "treasure-key" | "arena-key";
  seed: number;
  opened: number[];
  hits: number;
  misses: number;
}
export type ChallengeAction = { receipt: string; kind: "tile" | "claim"; index?: number };
export const arenaTarget = (r: ChestChallenge) =>
  ((Math.imul(r.seed + r.hits * 19, 1664525) >>> 0) + 1013904223) >>> 0;
export function treasureStars(r: ChestChallenge) {
  const slots = Array.from({ length: 9 }, (_, i) => i);
  let n = r.seed;
  for (let i = 8; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = n % (i + 1);
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots.slice(0, 3);
}
export const challengeComplete = (r: ChestChallenge) =>
  r.kind === "arena-key"
    ? r.hits >= 12 || r.misses >= 3
    : r.opened.length >= 6 || treasureStars(r).every((i) => r.opened.includes(i));
export function challengeAction(w: Wallet, a: ChallengeAction): Wallet {
  const r = w.chestChallenge;
  if (!r || r.receipt !== a.receipt) throw Error("This challenge has already ended.");
  if (w.crateReveal) throw Error("Collect your crate reward first.");
  if (a.kind === "claim") {
    if (!challengeComplete(r)) throw Error("Finish your challenge first.");
    const stars = treasureStars(r).filter((i) => r.opened.includes(i)).length;
    const gold = r.kind === "arena-key" ? (r.hits >= 12 ? 250 : 25) : stars * 75,
      gems = r.kind === "treasure-key" && stars === 3 ? 5 : 0;
    if (w.gold > 1e9 - gold || (w.gems ?? 0) > 1e9 - gems)
      throw Error("Make room in your wallet before collecting.");
    return { ...w, gold: w.gold + gold, gems: (w.gems ?? 0) + gems, chestChallenge: undefined };
  }
  if (challengeComplete(r)) throw Error("Collect your challenge reward.");
  if (!Number.isInteger(a.index) || a.index! < 0 || a.index! > 8) throw Error("Choose a tile.");
  if (r.kind === "treasure-key") {
    if (r.opened.includes(a.index!)) throw Error("That tile is already open.");
    return { ...w, chestChallenge: { ...r, opened: [...r.opened, a.index!] } };
  }
  const hit = a.index === arenaTarget(r) % 9;
  return {
    ...w,
    chestChallenge: { ...r, hits: r.hits + (hit ? 1 : 0), misses: r.misses + (hit ? 0 : 1) }
  };
}
export function restoreChallenge(raw: unknown): ChestChallenge | undefined {
  if (!raw || typeof raw !== "object") return;
  const r = raw as ChestChallenge;
  if (
    !["arena-key", "treasure-key"].includes(r.kind) ||
    typeof r.receipt !== "string" ||
    !/^[a-zA-Z0-9-]{1,80}$/.test(r.receipt) ||
    !Number.isInteger(r.seed) ||
    r.seed < 0 ||
    r.seed > 4294967295 ||
    !Number.isInteger(r.hits) ||
    r.hits < 0 ||
    r.hits > 12 ||
    !Number.isInteger(r.misses) ||
    r.misses < 0 ||
    r.misses > 3 ||
    !Array.isArray(r.opened) ||
    r.opened.length > 6 ||
    new Set(r.opened).size !== r.opened.length ||
    r.opened.some((i) => !Number.isInteger(i) || i < 0 || i > 8)
  )
    return;
  return {
    receipt: r.receipt,
    kind: r.kind,
    seed: r.seed,
    opened: [...r.opened],
    hits: r.hits,
    misses: r.misses
  };
}
