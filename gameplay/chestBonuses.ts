import type {Wallet} from './levelRewards';
export const CURRENCY_BONUSES=[
 {id:'coin-pouch',name:'Coin Pouch',value:75,gold:75,gems:0,description:'75 Gold, deposited directly into your workshop wallet.'},
 {id:'gold-cache',name:'Gold Cache',value:300,gold:200,gems:0,description:'200 Gold for your next workshop discovery.'},
 {id:'gold-jackpot',name:'Royal Gold Jackpot',value:1000,gold:1000,gems:0,description:'A rare windfall of 1,000 Gold.'},
 {id:'gem-pouch',name:'Gem Pouch',value:300,gold:0,gems:5,description:'5 workshop gems. Exchange five gems for 100 Gold.'},
 {id:'gem-cluster',name:'Crystal Cluster',value:600,gold:0,gems:20,description:'20 workshop gems. Exchange five gems for 100 Gold.'},
] as const;
export type CurrencyBonusId=typeof CURRENCY_BONUSES[number]['id'];
export const currencyBonus=(id:string)=>CURRENCY_BONUSES.find(b=>b.id===id);
export function exchangeChestGems(wallet:Wallet):Wallet{
 if(wallet.crateReveal)throw Error('Collect your current reward first.');
 if((wallet.gems??0)<5)throw Error('Collect five workshop gems first.');
 if(wallet.gold>1e9-100)throw Error('Your Gold wallet is full.');
 return {...wallet,gems:(wallet.gems??0)-5,gold:wallet.gold+100};
}
