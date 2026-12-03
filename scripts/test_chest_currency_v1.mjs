import {build} from 'esbuild';import assert from 'node:assert/strict';
const compiled=await build({stdin:{contents:"export * from './gameplay/chestBonuses';export * from './gameplay/workshopCrates';export * from './gameplay/levelRewards'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
for(const b of m.CURRENCY_BONUSES){
 const w={...m.emptyWallet(),gold:5000},pool=m.lootPool(w,'normal'),reward=pool.find(r=>r.id===b.id),odds=m.lootOdds(w,'normal');
 const tier=odds.find(t=>t.rarity===reward.rarity),before=odds.slice(0,odds.indexOf(tier)).reduce((a,t)=>a+t.chance,0),same=pool.filter(r=>r.rarity===reward.rarity);let rolls=[before+tier.chance/2,(same.indexOf(reward)+.5)/same.length];
 const next=m.openWorkshopCrate(w,'normal',()=>rolls.shift());assert.equal(next.gold,5000-125+b.gold);assert.equal(next.gems,b.gems);assert.equal(w.gold,5000);
 const restored=m.restoreCrateCollection(JSON.parse(JSON.stringify(next)));assert.equal(restored.crateReveal.reward.id,b.id);assert.equal(restored.gems,b.gems);
 const collected=m.collectCrateReward(next,next.crateReveal.receipt);assert.equal(collected.gold,next.gold);assert.equal(collected.gems,next.gems);assert.throws(()=>m.collectCrateReward(collected,next.crateReveal.receipt));
 if(b.gems){const exchanged=m.exchangeChestGems(collected);assert.equal(exchanged.gems,b.gems-5);assert.equal(exchanged.gold,collected.gold+100);assert.throws(()=>m.exchangeChestGems(next));}
}
assert.equal(m.restoreCrateCollection({gems:-1}).gems,0);assert.equal(m.restoreCrateCollection({}).gems,0);
assert.throws(()=>m.exchangeChestGems(m.emptyWallet()));assert(!m.lootPool({...m.emptyWallet(),gold:1e9,gems:1e9},'normal').some(r=>r.kind==='currency'));
console.log('PASS five currency rewards, atomic payouts, receipt recovery, no double grant, gem exchange, caps and old wallets.');
