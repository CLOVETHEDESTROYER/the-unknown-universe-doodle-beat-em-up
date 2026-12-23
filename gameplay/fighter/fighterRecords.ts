import { WALLET_KEY, emptyWallet } from '../levelRewards';
import type { PracticeChallengeId } from './fighterChallenges';

const RECORDS_KEY = 'unknownUniverse.fighterRecords.v1';

export interface FighterRecords {
  version: 1;
  wins: number;
  losses: number;
  winStreak: number;
  bestStreak: number;
  arcadeClears: string[];
  clearedDrills: string[];
  totalGoldEarned: number;
}

export function emptyFighterRecords(): FighterRecords {
  return {
    version: 1,
    wins: 0,
    losses: 0,
    winStreak: 0,
    bestStreak: 0,
    arcadeClears: [],
    clearedDrills: [],
    totalGoldEarned: 0,
  };
}

export function readFighterRecords(): FighterRecords {
  if (typeof window === 'undefined') return emptyFighterRecords();
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) return emptyFighterRecords();
    const parsed = JSON.parse(raw);
    if (parsed?.version !== 1) return emptyFighterRecords();
    return {
      version: 1,
      wins: Number.isFinite(parsed.wins) ? Math.max(0, Math.floor(parsed.wins)) : 0,
      losses: Number.isFinite(parsed.losses) ? Math.max(0, Math.floor(parsed.losses)) : 0,
      winStreak: Number.isFinite(parsed.winStreak) ? Math.max(0, Math.floor(parsed.winStreak)) : 0,
      bestStreak: Number.isFinite(parsed.bestStreak) ? Math.max(0, Math.floor(parsed.bestStreak)) : 0,
      arcadeClears: Array.isArray(parsed.arcadeClears) ? [...new Set<string>(parsed.arcadeClears.filter((x: unknown) => typeof x === 'string'))] : [],
      clearedDrills: Array.isArray(parsed.clearedDrills) ? [...new Set<string>(parsed.clearedDrills.filter((x: unknown) => typeof x === 'string'))] : [],
      totalGoldEarned: Number.isFinite(parsed.totalGoldEarned) ? Math.max(0, Math.floor(parsed.totalGoldEarned)) : 0,
    };
  } catch {
    return emptyFighterRecords();
  }
}

function saveFighterRecords(records: FighterRecords): FighterRecords {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    } catch {
      // ignore quota errors
    }
  }
  return records;
}

/** Safely credits Workshop Gold directly into the shared Kai's Workshop wallet. */
export function creditWorkshopGold(amount: number): number {
  if (typeof window === 'undefined' || !Number.isFinite(amount) || amount <= 0) return 0;
  const grant = Math.floor(amount);
  try {
    const raw = window.localStorage.getItem(WALLET_KEY);
    const wallet = raw ? JSON.parse(raw) : emptyWallet();
    if (wallet && wallet.version === 1 && Number.isSafeInteger(wallet.gold)) {
      wallet.gold = Math.min(1e9, wallet.gold + grant);
      window.localStorage.setItem(WALLET_KEY, JSON.stringify(wallet));
      window.dispatchEvent(new Event('unknown-universe:wallet-updated'));
      return grant;
    }
  } catch {
    // ignore storage failures
  }
  return 0;
}

export function recordFighterMatchOutcome(params: {
  playerWon: boolean;
  fighterId: string;
  mode: string;
  arcadeChampion: boolean;
  perfectRound?: boolean;
}): { records: FighterRecords; goldEarned: number } {
  const rec = readFighterRecords();
  let goldEarned = 0;
  if (params.mode === '1p_cpu' || params.mode === 'arcade_ladder') {
    if (params.playerWon) {
      rec.wins += 1;
      rec.winStreak += 1;
      rec.bestStreak = Math.max(rec.bestStreak, rec.winStreak);
      goldEarned = params.arcadeChampion ? 200 : params.mode === 'arcade_ladder' ? 50 : 40;
      if (params.perfectRound) goldEarned += 15;
      if (params.arcadeChampion && !rec.arcadeClears.includes(params.fighterId)) {
        rec.arcadeClears = [...rec.arcadeClears, params.fighterId];
      }
    } else {
      rec.losses += 1;
      rec.winStreak = 0;
    }
  }
  if (goldEarned > 0) {
    rec.totalGoldEarned += creditWorkshopGold(goldEarned);
  }
  return { records: saveFighterRecords(rec), goldEarned };
}

export function recordPracticeDrillClear(fighterId: string, challengeId: PracticeChallengeId): { records: FighterRecords; goldEarned: number } {
  const rec = readFighterRecords();
  const key = `${fighterId}:${challengeId}`;
  let goldEarned = 0;
  if (!rec.clearedDrills.includes(key)) {
    rec.clearedDrills = [...rec.clearedDrills, key];
    goldEarned = creditWorkshopGold(35);
    rec.totalGoldEarned += goldEarned;
  }
  return { records: saveFighterRecords(rec), goldEarned };
}
