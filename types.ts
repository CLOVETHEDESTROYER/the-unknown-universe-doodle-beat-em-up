
import type { PowerupLoadout } from './gameplay/powerups';
export type DifficultyMode = "EASY" | "HARD" | "X-GOD";
export type CharacterId = "killer_klause" | "turkey_king" | "shadow_kid" | "xgod" | "barrett" | "nico" | "ezra" | "teleportation_c" | "zgod" | "killer_kai" | "elytron";
export type TouchControlKey = 'left' | 'right' | 'up' | 'down' | 'attack' | 'shoot' | 'jump' | 'dash' | 'recall' | 'bomb' | 'dodge';
export type TouchControlState = Record<TouchControlKey, boolean> & { axisX: number; axisY: number };
declare global {
  interface Window {
    __unknownUniverseTouchControls?: Partial<TouchControlState>;
    __unknownUniverseGamepadControls?: Partial<TouchControlState>;
  }
}

export interface GameStats {
  chestBoosts?: {level:number;active:import('./gameplay/chestDiscoveries').ChestBoostId[]};
  rewardProgress?: { runId: string; startScore: number; startGems: number; startMonsters: number };
  stageMetrics?: import('./gameplay/stageRanks').StageClearMetrics;
  collectedGems?: { layoutVersion?: number;level:number;ids:string[]};
  supplyCrates?: import('./gameplay/supplyCrates').SupplyCrateSave;
  seasonalTheme?: import('./gameplay/seasonalTheme').SeasonalTheme;
  klauseInvincible?: boolean;
  completedEncounters?: string[];
  campaignCheckpoint?: { level: number; index: number; id?: string; layoutVersion?: number };
  flightSave?: { checkpoint: number; layoutVersion?: number; weapon: 'twin' | 'spread' | 'lance' | 'homing'; hits: number; collectedWeapons: number[]; collected: number[]; seed: number };
  isDying?: boolean;
  activeBossId?: string | null;
  equipment?: PowerupLoadout;
  score: number;
  souls: number;
  monstersDefeated: number;
  health: number;
  maxHealth: number;
  lives: number;
  maxLives: number;
  level: number;
  isGameOver: boolean;
  isVictory: boolean;
  swordUnlocked: boolean;
  hasFlameSword: boolean;
  swordDurability: number;
  maxSwordDurability: number;
  shieldUnlocked: boolean;
  inkShieldReady: boolean;
  dinioUnlocked: boolean;
  hasDinio: boolean;
  doghostUnlocked: boolean;
  hasDoghost: boolean;
  teleportationCUnlocked: boolean;
  hasTeleportationC: boolean;
  gravityCoreUnlocked: boolean;
  gravityCoreCharges: number;
  selectedCharacterId: CharacterId;
  characterPowerUnlocked: boolean;
}

export interface DoodleIdea {
  name: string;
  description: string;
  parts: string[];
}
