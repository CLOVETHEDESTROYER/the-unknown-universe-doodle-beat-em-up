import {kaiPosterPath} from './kaiWorkshopArt';
import type {Wallet} from './levelRewards';
import {SHOP_ITEMS,isHolidayShopItem,isSupply,type ShopItemId,type SupplyId} from './shopCatalog';
import {COLLECTIBLE_CARDS,isCardId,isHolidayCard,type CardId,type CollectibleCard} from './collectibleCards';
import {CURRENCY_BONUSES,currencyBonus,type CurrencyBonusId} from './chestBonuses';
import {DISCOVERIES,isDiscovery,isHolidayDiscovery,discoveryAvailable,restoreDiscoveries,type DiscoveryId} from './chestDiscoveries';
import {isChristmasAvailable} from './christmasEvent';

export const RARITIES = ['common','rare','epic','legendary','ultra'] as const;
export type Rarity = typeof RARITIES[number];
export type CrateId = 'normal'|'legendary'|'christmas';
export const CRATES = {
  normal:{name:'Normal Crate',price:125,description:'Oak, iron, and a little mystery.',weights:{common:60,rare:28,epic:10,legendary:1.9,ultra:.1}},
  legendary:{name:'Legendary Crate',price:400,description:'Forged in metal. Studded with gems. Epic or better.',weights:{common:0,rare:0,epic:75,legendary:24.5,ultra:.5}},
  christmas:{name:'Christmas Crate',price:250,description:'Wrapped in crimson, pine, and gold. Two holiday gifts inside — never duplicates.',weights:{common:0,rare:45,epic:40,legendary:15,ultra:0}},
} as const;
export interface LootReward {kind:'item'|'card'|'currency'|'discovery';id:ShopItemId|CardId|CurrencyBonusId|DiscoveryId;name:string;value:number;rarity:Rarity;description:string}
export interface CrateReveal {receipt:string;crate:CrateId;reward:LootReward;rewards?:LootReward[];openedAt:number}
export const rarityForValue=(value:number):Rarity=>value<=200?'common':value<=400?'rare':value<=650?'epic':'legendary';
export const cardRarity=(card:CollectibleCard):Rarity=>'rarity' in card?card.rarity:rarityForValue(card.value);
export const LOOT:LootReward[] = [
  ...SHOP_ITEMS.filter(item=>!isHolidayShopItem(item.id)).map(item=>({kind:'item' as const,id:item.id,name:item.name,value:item.price,rarity:rarityForValue(item.price),description:item.description})),
  ...COLLECTIBLE_CARDS.filter(card=>!isHolidayCard(card.id)).map(card=>({kind:'card' as const,id:card.id,name:card.name,value:card.value,rarity:cardRarity(card),description:card.description})),
  ...CURRENCY_BONUSES.map(b=>({kind:'currency' as const,id:b.id,name:b.name,value:b.value,rarity:rarityForValue(b.value),description:b.description})),
  ...DISCOVERIES.filter(b=>!isHolidayDiscovery(b.id)).map(b=>({kind:'discovery' as const,id:b.id,name:b.name,value:b.value,rarity:rarityForValue(b.value),description:b.description})),
];
export const CHRISTMAS_LOOT:LootReward[] = [
  ...SHOP_ITEMS.filter(item=>isHolidayShopItem(item.id)).map(item=>({kind:'item' as const,id:item.id,name:item.name,value:item.price,rarity:rarityForValue(item.price),description:item.description})),
  ...COLLECTIBLE_CARDS.filter(card=>isHolidayCard(card.id)).map(card=>({kind:'card' as const,id:card.id,name:card.name,value:card.value,rarity:cardRarity(card),description:card.description})),
  ...DISCOVERIES.filter(b=>isHolidayDiscovery(b.id)).map(b=>({kind:'discovery' as const,id:b.id,name:b.name,value:b.value,rarity:rarityForValue(b.value),description:b.description})),
];
export const ALL_LOOT:LootReward[] = [...LOOT, ...CHRISTMAS_LOOT];
export const crateCatalog = (crate:CrateId) => crate==='christmas' ? CHRISTMAS_LOOT : LOOT;

/** Owned permanent rewards leave the pool. Consumables remain useful and can repeat. */
export function lootPool(wallet:Wallet,crate:CrateId){
  return crateCatalog(crate).filter(reward=>CRATES[crate].weights[reward.rarity]>0&&(reward.kind==='discovery'
    ?isDiscovery(reward.id)&&discoveryAvailable(wallet,reward.id):reward.kind==='currency'
    ? wallet.gold<=1e9-currencyBonus(reward.id)!.gold&&(wallet.gems??0)<=1e9-currencyBonus(reward.id)!.gems
    :reward.kind==='card'
    ?!wallet.cards.includes(reward.id as CardId)
    :isSupply(reward.id)?(wallet.inventory[reward.id]??0)<999:!wallet.owned.includes(reward.id as ShopItemId)));
}
export function lootOdds(wallet:Wallet,crate:CrateId){
  const pool=lootPool(wallet,crate);
  const total=RARITIES.reduce((sum,rarity)=>sum+(pool.some(reward=>reward.rarity===rarity)?CRATES[crate].weights[rarity]:0),0);
  return RARITIES.map(rarity=>{
    const count=pool.filter(reward=>reward.rarity===rarity).length;
    const chance=count&&total?CRATES[crate].weights[rarity]/total:0;
    return {rarity,count,chance,each:count?chance/count:0};
  });
}
export function crateBlock(wallet:Wallet,crate:CrateId,now=Date.now()):string|null {
  if(crate==='christmas'&&!isChristmasAvailable(now))return 'The Christmas Crate has ended for the season. Collected holiday items stay yours.';
  if(wallet.crateReveal)return 'Collect your current reward first.';
  if(wallet.chestChallenge)return 'Finish your optional challenge in Your inventory first.';
  if(wallet.gold<CRATES[crate].price)return `You need ${CRATES[crate].price-wallet.gold} more Gold.`;
  return lootPool(wallet,crate).length?null:crate==='christmas'?'You have collected every Christmas Crate discovery!':'You have collected every available reward in this crate.';
}
const randomUnit=()=>crypto.getRandomValues(new Uint32Array(1))[0]/0x100000000;

function rollSingleReward(wallet:Wallet,crate:CrateId,random:()=>number):LootReward {
  const pool=lootPool(wallet,crate),odds=lootOdds(wallet,crate);
  const roll=random();if(!Number.isFinite(roll)||roll<0||roll>=1)throw Error('Could not roll a reward. Please try again.');
  let threshold=0;
  const tier=odds.find(entry=>{threshold+=entry.chance;return roll<threshold;})??odds.filter(entry=>entry.count).at(-1)!;
  const candidates=pool.filter(reward=>reward.rarity===tier.rarity);
  const choice=random();if(!Number.isFinite(choice)||choice<0||choice>=1)throw Error('Could not roll a reward. Please try again.');
  return candidates[Math.floor(choice*candidates.length)];
}

function grantReward(wallet:Wallet,reward:LootReward):Wallet {
  const next:Wallet={...wallet};
  if(reward.kind==='discovery'&&isDiscovery(reward.id))next.discoveries={...wallet.discoveries,[reward.id]:(wallet.discoveries?.[reward.id]??0)+1};
  else if(reward.kind==='currency'){const bonus=currencyBonus(reward.id)!;next.gold+=bonus.gold;next.gems=(wallet.gems??0)+bonus.gems;}
  else if(reward.kind==='card')next.cards=[...wallet.cards,reward.id as CardId];
  else if(isSupply(reward.id))next.inventory={...wallet.inventory,[reward.id]:(wallet.inventory[reward.id]??0)+1};
  else next.owned=[...wallet.owned,reward.id as ShopItemId];
  return next;
}

/** Charge, grant, and recovery receipt are saved together before the opening animation. */
export function openWorkshopCrate(wallet:Wallet,crate:CrateId,random:()=>number=randomUnit,now=Date.now()):Wallet {
  if(!Object.hasOwn(CRATES,crate))throw Error('Unknown crate.');
  const blocked=crateBlock(wallet,crate,now);if(blocked)throw Error(blocked);
  const first=rollSingleReward(wallet,crate,random);
  let next:Wallet=grantReward({...wallet,gold:wallet.gold-CRATES[crate].price,cratesOpened:Math.min(1e9,wallet.cratesOpened+1)},first);
  const rewards:LootReward[]=[first];
  // Christmas Crate awards 2 distinct non-duplicate discoveries whenever at least 2 remain!
  if(crate==='christmas'&&lootPool(next,'christmas').length>0){
    const second=rollSingleReward(next,'christmas',random);
    next=grantReward(next,second);
    rewards.push(second);
  }
  next.crateReveal={receipt:crypto.randomUUID(),crate,reward:rewards[0],...(rewards.length>1?{rewards}:{}),openedAt:now};
  return next;
}
export function collectCrateReward(wallet:Wallet,receipt:string):Wallet {
  if(wallet.crateReveal?.receipt!==receipt)throw Error('This reward has already been collected.');
  return {...wallet,crateReveal:null};
}

function rewardPresentInWallet(reward:LootReward,raw:Record<string,unknown>,restoredDiscoveries:ReturnType<typeof restoreDiscoveries>,inventory:Partial<Record<SupplyId,number>>,cards:CardId[]):boolean {
  if(reward.kind==='discovery')return isDiscovery(reward.id)&&(Boolean(restoredDiscoveries.discoveries[reward.id])||Boolean(restoredDiscoveries.chestStyles[reward.id as never])||Boolean(restoredDiscoveries.holidayGifts.includes(reward.id)));
  if(reward.kind==='currency')return true;
  if(reward.kind==='card')return cards.includes(reward.id as CardId);
  if(isSupply(reward.id))return Boolean(inventory[reward.id]);
  return Array.isArray(raw.owned)&&raw.owned.includes(reward.id);
}

/** Optional extension fields never invalidate an existing wallet or campaign save. */
export function restoreCrateCollection(raw:Record<string,unknown>){
  const restoredDiscoveries=restoreDiscoveries(raw);
  const inventory:Partial<Record<SupplyId,number>>={};
  if(raw.inventory&&typeof raw.inventory==='object')for(const [id,count] of Object.entries(raw.inventory)){
    if(isSupply(id)&&Number.isSafeInteger(count)&&Number(count)>0&&Number(count)<=999)inventory[id]=Number(count);
  }
  const cards:CardId[]=Array.isArray(raw.cards)?[...new Set(raw.cards.filter(isCardId))]:[];
  let crateReveal:CrateReveal|null=null;
  const opening=raw.crateReveal as CrateReveal|undefined;
  if(opening&&typeof opening==='object'&&typeof opening.receipt==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(opening.receipt)
    &&(opening.crate==='normal'||opening.crate==='legendary'||opening.crate==='christmas')&&Number.isSafeInteger(opening.openedAt)&&opening.openedAt>0){
    const rawList=Array.isArray(opening.rewards)&&opening.rewards.length>0?opening.rewards:opening.reward?[opening.reward]:[];
    const matched=rawList.map(entry=>ALL_LOOT.find(candidate=>candidate.id===entry?.id&&candidate.kind===entry?.kind)).filter((r):r is LootReward=>Boolean(r));
    // Receipts only restore the presentation. They never grant an item a second time.
    if(matched.length===rawList.length&&matched.length>0&&matched.every(r=>rewardPresentInWallet(r,raw,restoredDiscoveries,inventory,cards))){
      crateReveal={receipt:opening.receipt,crate:opening.crate,reward:matched[0],...(matched.length>1?{rewards:matched}:{}),openedAt:opening.openedAt};
    }
  }
  return {...restoredDiscoveries,inventory,cards,crateReveal,gems:Number.isSafeInteger(raw.gems)&&Number(raw.gems)>=0&&Number(raw.gems)<=1e9?Number(raw.gems):0,cratesOpened:Number.isSafeInteger(raw.cratesOpened)&&Number(raw.cratesOpened)>=0&&Number(raw.cratesOpened)<=1e9?Number(raw.cratesOpened):0};
}

const legacyArt:Partial<Record<ShopItemId,string>>={
  'blaster-kit':'blaster','sword-kit':'sword','storm-kit':'storm','rapid-kit':'rapid','fan-kit':'fan','homing-kit':'homing',
  'heart-kit':'heart','dinio-orb':'dinio','doghost-orb':'doghost','teleport-orb':'teleportation-c','gravity-kit':'gravity','kai-arm-kit':'kai-arm',
};
export function lootItemArt(id:ShopItemId){
  return legacyArt[id]?`/workshop/v1/${legacyArt[id]}-poster.webp`:kaiPosterPath(id);
}
