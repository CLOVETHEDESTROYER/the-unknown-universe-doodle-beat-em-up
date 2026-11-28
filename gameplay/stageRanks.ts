export type ArcadeRank = "S" | "A" | "B" | "C";

export interface StageClearMetrics {
  captivesRescued: number;
  captivesTotal: number;
  maxCombo: number;
  structuresDestroyed: number;
  miniBossDefeated: boolean;
  deaths: number;
}

export const BEST_RANKS_KEY = "unknownUniverse.bestRanks.v1";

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
