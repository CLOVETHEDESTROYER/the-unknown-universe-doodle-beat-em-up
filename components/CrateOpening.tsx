import React,{useEffect,useRef,useState} from 'react';
import {playSfx} from '../audio/gameAudio';
import {CRATES,lootItemArt,type CrateId,type CrateReveal,type LootReward} from '../gameplay/workshopCrates';
import {cardArt,type CardId} from '../gameplay/collectibleCards';
import {isSupply,type ShopItemId} from '../gameplay/shopCatalog';

export type CratePhase='preparing'|'shaking'|'charging'|'burst'|'revealed';
export function CrateSprite({crate,frame=0}:{crate:CrateId;frame?:number}){
  return <div className="crate-sprite" aria-hidden="true" data-crate={crate} data-frame={frame}
    style={{backgroundImage:`url('/workshop/crates-v2/${crate}${frame===0?'-poster':''}.webp')`,backgroundSize:frame===0?'100% 100%':'400% 100%',backgroundPosition:`${frame/3*100}% 0`}}/>;
}
function rewardArtUrl(reward:LootReward){
  return (reward.kind==='currency'||reward.kind==='discovery')?`/workshop/bonuses-v1/${reward.id}.webp`:reward.kind==='card'?cardArt(reward.id as CardId):lootItemArt(reward.id as ShopItemId);
}
function rewardTypeLabel(reward:LootReward){
  return reward.kind==='currency'?'CURRENCY':reward.kind==='card'?'CHARACTER ART':reward.kind==='discovery'?'HOLIDAY BONUS':isSupply(reward.id)?'SUPPLY':'ITEM';
}
const CrateOpening:React.FC<{opening:CrateReveal;animate:boolean;error:string;onCollect:(gallery:boolean)=>void;onPhase:(phase:CratePhase)=>void}>=({opening,animate,error,onCollect,onPhase})=>{
  const [phase,setPhase]=useState<CratePhase>(animate?'preparing':'revealed');
  const [ready,setReady]=useState(false),[artError,setArtError]=useState(false);
  const timers=useRef<number[]>([]),control=useRef<HTMLButtonElement>(null),skipped=useRef(false);
  const reduced=useRef(matchMedia('(prefers-reduced-motion: reduce)').matches).current;
  const rewards=opening.rewards&&opening.rewards.length>1?opening.rewards:[opening.reward];
  const isDual=rewards.length>1;
  const reward=rewards[0],isCard=reward.kind==='card';
  const art=rewardArtUrl(reward);
  const clear=()=>{timers.current.forEach(window.clearTimeout);timers.current=[];};
  const skip=()=>{skipped.current=true;clear();setPhase('revealed');};
  useEffect(()=>{
    let cancelled=false;
    const list=opening.rewards&&opening.rewards.length>1?opening.rewards:[opening.reward];
    const sources=[`/workshop/crates-v2/${opening.crate}.webp`,...list.map(rewardArtUrl)];
    const images=sources.map(src=>new Promise<void>(resolve=>{const image=new Image();image.onload=()=>resolve();image.onerror=()=>resolve();image.src=src;}));
    void Promise.all(images).then(()=>{if(!cancelled)setReady(true);});
    return()=>{cancelled=true;};
  },[opening]);
  useEffect(()=>{
    if(!animate||!ready||skipped.current)return;
    if(reduced){setPhase('revealed');return;}
    setPhase('shaking');playSfx('landing',{preview:true,volume:.6});
    timers.current=[window.setTimeout(()=>{setPhase('charging');playSfx('blasterChargeReady',{preview:true,volume:.5});},1000),
      window.setTimeout(()=>{setPhase('burst');playSfx('explosion',{preview:true,volume:.6});},1450),
      window.setTimeout(()=>{setPhase('revealed');playSfx('powerup',{preview:true,volume:.75});},2050)];
    return clear;
  },[animate,ready,reduced]);
  useEffect(()=>{onPhase(phase);control.current?.focus();},[phase,onPhase]);
  const revealed=phase==='revealed',frame=revealed?3:phase==='burst'?2:phase==='charging'?1:0;
  const hasCard=rewards.some(r=>r.kind==='card'),allCurrency=rewards.every(r=>r.kind==='currency');
  return <section className={`crate-opening rarity-${reward.rarity} phase-${phase} ${isCard&&!isDual?'reward-is-card':''} ${isDual?'reward-is-dual':''}`} aria-label="Crate reward" data-phase={phase}
    onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(!revealed)skip();}}}>
    <div className="opening-topline"><span>{CRATES[opening.crate].name}</span><span>{revealed?(isDual?'TWO HOLIDAY DISCOVERIES':'YOUR DISCOVERY'):'A LITTLE MYSTERY…'}</span></div>
    <div className="opening-stage">
      <div className="opening-rays" aria-hidden="true"/><div className="opening-shockwave" aria-hidden="true"/>
      <div className="opening-sparks" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{'--spark-angle':`${i*15}deg`,'--spark-distance':`${125+i%5*24}px`,'--spark-delay':`${i%4*35}ms`} as React.CSSProperties}/>)}</div>
      <div className="opening-chest"><CrateSprite crate={opening.crate} frame={frame}/></div>
      {revealed&&(isDual?<div className="opening-dual-rewards" data-testid="dual-crate-rewards">{rewards.map((entry,idx)=>{
        const entryCard=entry.kind==='card',entryArt=rewardArtUrl(entry);
        return <article key={entry.id} className={`opening-dual-card rarity-${entry.rarity} ${entryCard?'is-card':'is-item'}`} data-reward-slot={idx}>
          <div className="opening-dual-art"><img src={entryArt} alt={entry.description} width={entryCard?200:168} height={entryCard?300:168}/></div>
          <span className="opening-rarity">{entry.rarity} {rewardTypeLabel(entry)}</span>
          <h3>{entry.name}</h3>
          <p>{entry.description}</p>
        </article>;
      })}</div>:<div className={`opening-reward ${isCard?'opening-card':'opening-item'}`}>
        {artError?<div className="reward-art-error">{reward.name}<small>Artwork is still loading. Your reward is saved.</small></div>:<img src={art} alt={reward.description} width={isCard?320:256} height={isCard?480:256} onError={()=>setArtError(true)}/>}
      </div>)}
    </div>
    <div className="opening-caption" aria-live="polite">{revealed?isDual?<><h2>{rewards.map(r=>r.name).join(' + ')}</h2><p>Both Christmas Crate discoveries are permanently yours to keep.</p><small>Holiday discoveries never duplicate — even after the Christmas season ends, everything you unwrapped stays in your collection.</small></>:<><span className="opening-rarity">{reward.rarity} {reward.kind==='currency'?'CURRENCY':isCard?'CHARACTER ART':isSupply(reward.id)?'SUPPLY':'ITEM'}</span><h2>{reward.name}</h2><p>{reward.description}</p><small>{reward.kind==='discovery'?'Saved to Chest bonuses in your inventory.':reward.kind==='currency'?'Added to your workshop wallet.':isCard?'Saved to your character gallery.':isSupply(reward.id)?'Saved to your inventory. Use it between levels.':'Added to your inventory. Equip it whenever you like.'}</small></>:<><h2>{phase==='preparing'?'Getting your crate ready…':phase==='burst'?'Here it comes!':'What’s inside?'}</h2><p>{opening.crate==='christmas'?'Unwrapping your holiday gifts…':'Your discovery is on its way.'}</p></>}</div>
    {error&&<p role="alert" className="workshop-error">{error}</p>}
    <div className="opening-actions">{revealed?<>{!allCurrency&&<button type="button" ref={control} className="workshop-primary" onClick={()=>onCollect(true)}>{hasCard?'View in gallery':'View in inventory'}</button>}<button type="button" className="workshop-secondary" onClick={()=>onCollect(false)}>Back to crates</button></>:<button ref={control} type="button" className="opening-skip" onClick={skip}>Skip animation</button>}</div>
  </section>;
};
export default CrateOpening;
