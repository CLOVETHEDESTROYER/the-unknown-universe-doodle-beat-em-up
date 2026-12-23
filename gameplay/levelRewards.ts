import type { GameStats } from '../types';
import { parseCampaignSave, type CampaignSave } from './campaignSave';
import {DEFAULT_COSMETICS,isPermanentShopItem,isSupply,restoreCosmetics,type CosmeticLoadout,type ShopItemId,type SupplyId} from './shopCatalog';
import {restoreCrateCollection,type CrateReveal} from './workshopCrates';
import type {CardId} from './collectibleCards';
import {computeArcadeRank,isFullItemSweep,recordBestRank,sweepAchievementTitle,type ArcadeRank,type StageClearMetrics} from './stageRanks';

export const WALLET_KEY = 'unknownUniverse.wallet.v1';
export const COLLECTOR_SWEEP_GOLD = 150;
export const COLLECTOR_SWEEP_GEMS = 2;
export const GRAND_SWEEP_GOLD = 500;
export const GRAND_SWEEP_GEMS = 5;
export interface LevelResult {
  receiptId: string; level: number; points: number; totalPoints: number; gems: number; monsters: number;
  pickupGold: number; clearGold: number; performanceGold: number; earnedGold: number;
  bonusGold?:number;collectorBonusGold?:number;collectorAchievement?:string;collectorBonusGems?:number;
  rank?: ArcadeRank; metrics?: StageClearMetrics;
}
export interface PendingResult { result: LevelResult; campaign: CampaignSave;stage?:'results'|'shop';purchases?:SupplyId[] }
export interface Wallet { chestStyles?:Partial<Record<import('./chestDiscoveries').GroundChestStyle,boolean>>;enabledChestStyles?:Partial<Record<import('./chestDiscoveries').GroundChestStyle,boolean>>; chestChallenge?:import('./chestChallenges').ChestChallenge; discoveries?:Partial<Record<import('./chestDiscoveries').DiscoveryId,number>>;journalPages?:string[];holidayGifts?:string[]; version: 1; gold: number; receipts: string[]; pending: PendingResult | null;owned:ShopItemId[];equipped:CosmeticLoadout;
  inventory:Partial<Record<SupplyId,number>>;cards:CardId[];crateReveal:CrateReveal|null;cratesOpened:number;gems?:number }
export const emptyWallet = (): Wallet => ({version:1,gold:0,receipts:[],pending:null,owned:[],equipped:{...DEFAULT_COSMETICS},
  inventory:{},cards:[],crateReveal:null,cratesOpened:0});

/** A level's starting totals survive checkpoints, quit/resume, and renderer remounts. */
export function trackRewardRun(stats: GameStats): GameStats {
  const runId=()=>crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('-');
  return stats.rewardProgress ? stats : {...stats,rewardProgress:{runId:runId(),
    startScore:stats.score,startGems:stats.souls,startMonsters:stats.monstersDefeated}};
}
export function nextRewardLevel(stats: GameStats): GameStats {
  const tracked=trackRewardRun(stats);
  return {...tracked,collectedGems:undefined,rewardProgress:{runId:tracked.rewardProgress!.runId,
    startScore:stats.score,startGems:stats.souls,startMonsters:stats.monstersDefeated}};
}
export function levelResult(before: GameStats, after: GameStats): LevelResult {
  const start=trackRewardRun(before).rewardProgress!;
  const points=Math.max(0,after.score-start.startScore),gems=Math.max(0,after.souls-start.startGems);
  const pickupGold=gems*5,clearGold=100;
  // Coins already grant 100 points; don't turn their points or the clear bonus into a second payout.
  const performanceGold=Math.min(150,Math.floor(Math.max(0,points-gems*100-900)/1000)*10);
  const bonusGold=before.chestBoosts?.level===before.level&&before.chestBoosts.active.includes('gold-rush')?pickupGold:0;
  const metrics=after.stageMetrics;
  const allItems=isFullItemSweep(metrics);
  const collectorBonusGold=allItems?COLLECTOR_SWEEP_GOLD:0;
  const rank=computeArcadeRank({points,metrics});
  return {receiptId:`${start.runId}:${before.level}`,level:before.level,points,totalPoints:after.score,gems,
    monsters:Math.max(0,after.monstersDefeated-start.startMonsters),pickupGold,clearGold,performanceGold,
    earnedGold:pickupGold+clearGold+performanceGold+bonusGold+collectorBonusGold,
    ...(bonusGold?{bonusGold}:{}),
    ...(collectorBonusGold?{collectorBonusGold,collectorAchievement:sweepAchievementTitle(before.level)}:{}),
    rank,...(metrics?{metrics}:{})};
}

/** An unfinished attempt can show its tally without crediting completion rewards. */
export function unfinishedLevelResult(stats: GameStats): LevelResult {
  return {...levelResult(stats,stats),pickupGold:0,clearGold:0,performanceGold:0,bonusGold:0,earnedGold:0};
}

export function readWallet(defaults: GameStats): Wallet {
  try {
    const raw=localStorage.getItem(WALLET_KEY);
    if (!raw) return emptyWallet();
    const w=JSON.parse(raw);
    if(w.version!==1||!Number.isSafeInteger(w.gold)||w.gold<0||w.gold>1e9||!Array.isArray(w.receipts)
      ||!w.receipts.every((id:unknown)=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}:[1-6]$/.test(id))) return emptyWallet();
    let pending:PendingResult|null=null;
    if(w.pending){
      const r=w.pending.result,campaign=parseCampaignSave(JSON.stringify(w.pending.campaign),defaults,true);
      if(!r||!campaign||!Number.isInteger(r.level)||r.level<1||r.level>6||!w.receipts.includes(r.receiptId)
        ||r.receiptId!==`${campaign.stats.rewardProgress?.runId}:${r.level}`
        ||campaign.story!==`level${r.level}`||campaign.stats.level!==Math.min(6,r.level+1)
        ||!['points','totalPoints','gems','monsters','pickupGold','clearGold','performanceGold','earnedGold']
          .every(k=>Number.isSafeInteger(r[k])&&r[k]>=0&&r[k]<=1e9)
        ||r.pickupGold!==r.gems*5||r.clearGold!==100||r.performanceGold>150
        // A new workshop activation replaces the previous stage's boost metadata.
        // Validate the banked payout itself so that replacement cannot invalidate the wallet.
        ||(r.bonusGold!==undefined&&(!Number.isSafeInteger(r.bonusGold)||r.bonusGold!==r.pickupGold))
        ||(r.collectorBonusGold!==undefined&&(!Number.isSafeInteger(r.collectorBonusGold)||r.collectorBonusGold<0||r.collectorBonusGold>COLLECTOR_SWEEP_GOLD+GRAND_SWEEP_GOLD))
        ||r.earnedGold!==r.pickupGold+r.clearGold+r.performanceGold+(r.bonusGold??0)+(r.collectorBonusGold??0)||r.totalPoints!==campaign.stats.score) return emptyWallet();
      if(w.pending.stage!==undefined&&!['results','shop'].includes(w.pending.stage))return emptyWallet();
      if(w.pending.purchases!==undefined&&(!Array.isArray(w.pending.purchases)||!w.pending.purchases.every(isSupply)))return emptyWallet();
      pending={result:r,campaign,stage:w.pending.stage??'results',purchases:[...new Set<SupplyId>(w.pending.purchases??[])]};
    }
    const owned:ShopItemId[]=Array.isArray(w.owned)?[...new Set<ShopItemId>(w.owned.filter(isPermanentShopItem))]:[];
    return {version:1,gold:w.gold,receipts:[...new Set<string>(w.receipts)],pending,owned,equipped:restoreCosmetics(w.equipped,owned),...restoreCrateCollection(w)};
  } catch { return emptyWallet(); }
}

/** Credit and pending results are one atomic storage write, so reload cannot split them. */
export function bankLevelResult(wallet: Wallet, pending: PendingResult): Wallet {
  const claimed=wallet.receipts.includes(pending.result.receiptId);
  if(pending.result.rank)recordBestRank(pending.result.level,pending.result.rank);
  const bonusGems = claimed ? 0 : (pending.result.collectorBonusGems ?? 0);
  const next:Wallet={...wallet,version:1,gold:Math.min(1e9,wallet.gold+(claimed?0:pending.result.earnedGold)),
    gems:Math.min(1e9,(wallet.gems??0)+bonusGems),
    receipts:claimed?wallet.receipts:[...wallet.receipts,pending.result.receiptId],pending};
  localStorage.setItem(WALLET_KEY,JSON.stringify(next));
  return next;
}
export function acknowledgeResults(wallet: Wallet): Wallet {
  const next:Wallet={...wallet,pending:null};
  localStorage.setItem(WALLET_KEY,JSON.stringify(next));
  return next;
}
