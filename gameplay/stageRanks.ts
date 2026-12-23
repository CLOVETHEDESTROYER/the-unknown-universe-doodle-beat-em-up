export type ArcadeRank = "S" | "A" | "B" | "C";

export interface StageClearMetrics {
  captivesRescued: number;
  captivesTotal: number;
  maxCombo: number;
  structuresDestroyed: number;
  miniBossDefeated: boolean;
  deaths: number;
  itemsCollected?: number;
  itemsTotal?: number;
}

export const BEST_RANKS_KEY = "unknownUniverse.bestRanks.v1";
export const HERO_CLEARS_KEY = "unknownUniverse.heroClears.v1";
export const LEVEL_SWEEPS_KEY = "unknownUniverse.levelSweeps.v1";

export const CAMPAIGN_CHAPTERS = [
  { level: 1, name: "The Scratch", tag: "Schoolyard & Iron Dozer", sweepTitle: "Scratch Scavenger" },
  { level: 2, name: "The Graveyard", tag: "Moonlit Crypt & Dark Dragon", sweepTitle: "Crypt Collector" },
  { level: 3, name: "The Furnace", tag: "Lava Works & Underground Rail", sweepTitle: "Furnace Hoarder" },
  { level: 4, name: "The Witchwood", tag: "Ruins, River Ferry & Kilina", sweepTitle: "Witchwood Forager" },
  { level: 5, name: "Starbreak Run", tag: "Orbital Flight & Void Pursuer", sweepTitle: "Starbreak Sweeper" },
  { level: 6, name: "The Dread Planet", tag: "Maglev Core & Void Regent", sweepTitle: "Dread Completionist" },
] as const;

export function sweepAchievementTitle(level: number): string {
  return CAMPAIGN_CHAPTERS.find((c) => c.level === level)?.sweepTitle ?? `Level ${level} Collector`;
}

export function isFullItemSweep(metrics?: StageClearMetrics): boolean {
  return Boolean(
    metrics &&
      typeof metrics.itemsTotal === "number" &&
      metrics.itemsTotal > 0 &&
      typeof metrics.itemsCollected === "number" &&
      metrics.itemsCollected >= metrics.itemsTotal,
  );
}

export function readLevelSweeps(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LEVEL_SWEEPS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return [...new Set<number>(raw.filter((n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 6))].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function recordLevelSweep(level: number): {
  sweeps: number[];
  isNewSweep: boolean;
  completedAllSix: boolean;
} {
  const current = readLevelSweeps();
  const isNewSweep = level >= 1 && level <= 6 && !current.includes(level);
  if (isNewSweep) {
    current.push(level);
    current.sort((a, b) => a - b);
    try {
      localStorage.setItem(LEVEL_SWEEPS_KEY, JSON.stringify(current));
    } catch {
      // ignore storage failures
    }
  }
  return {
    sweeps: current,
    isNewSweep,
    completedAllSix: isNewSweep && current.length === 6,
  };
}

export function highestUnlockedChapter(
  ranks: Partial<Record<number, ArcadeRank>>,
  rosterUnlocked: boolean,
): number {
  if (rosterUnlocked) return 6;
  let maxCleared = 0;
  for (let lv = 1; lv <= 6; lv++) {
    if (ranks[lv]) maxCleared = lv;
  }
  return Math.min(6, Math.max(1, maxCleared + 1));
}

export function readClearedHeroes(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HERO_CLEARS_KEY) || "[]");
    return Array.isArray(raw) ? [...new Set<string>(raw.filter((x: unknown) => typeof x === "string"))] : [];
  } catch {
    return [];
  }
}

export function recordHeroCampaignClear(heroId: string): string[] {
  const current = readClearedHeroes();
  if (!current.includes(heroId)) {
    current.push(heroId);
    try {
      localStorage.setItem(HERO_CLEARS_KEY, JSON.stringify(current));
    } catch {
      // ignore storage failure
    }
  }
  return current;
}

const RANK_ORDER: Record<ArcadeRank, number> = { C: 1, B: 2, A: 3, S: 4 };

export function computeArcadeRank(input: {
  points: number;
  metrics?: StageClearMetrics;
}): ArcadeRank {
  const m = input.metrics;
  let score = 0;

  if (input.points >= 4500) score += 35;
  else if (input.points >= 2800) score += 26;
  else if (input.points >= 1600) score += 18;
  else score += 10;

  if (m) {
    if (m.deaths === 0) score += 25;
    else if (m.deaths === 1) score += 12;

    if (m.captivesTotal > 0) {
      score += Math.round((m.captivesRescued / m.captivesTotal) * 20);
    } else {
      score += 10;
    }

    if (m.maxCombo >= 6) score += 15;
    else if (m.maxCombo >= 3) score += 9;
    else if (m.maxCombo >= 2) score += 4;

    if (m.miniBossDefeated) score += 12;
    score += Math.min(10, m.structuresDestroyed * 2);
    if (isFullItemSweep(m)) score += 15;
  }

  if (score >= 82) return "S";
  if (score >= 62) return "A";
  if (score >= 42) return "B";
  return "C";
}

export function readBestRanks(): Partial<Record<number, ArcadeRank>> {
  try {
    const raw = JSON.parse(localStorage.getItem(BEST_RANKS_KEY) || "{}");
    const result: Partial<Record<number, ArcadeRank>> = {};
    for (const key of Object.keys(raw)) {
      const lv = Number(key);
      const rank = raw[key];
      if (lv >= 1 && lv <= 6 && (rank === "S" || rank === "A" || rank === "B" || rank === "C")) {
        result[lv] = rank;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function recordBestRank(level: number, rank: ArcadeRank): {
  ranks: Partial<Record<number, ArcadeRank>>;
  isNewBest: boolean;
} {
  const current = readBestRanks();
  const prev = current[level];
  const isNewBest = !prev || RANK_ORDER[rank] > RANK_ORDER[prev];
  if (isNewBest) {
    current[level] = rank;
    try {
      localStorage.setItem(BEST_RANKS_KEY, JSON.stringify(current));
    } catch {
      // Private browsing may deny storage.
    }
  }
  return { ranks: current, isNewBest };
}
