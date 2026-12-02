import type { CharacterId } from '../types';
import type { PowerupId } from './powerups';
import type { InputDeviceKind } from './controlPreferences';

export interface AttackCapability { id:string; primary:string; charge:boolean; aim:boolean; ranged:boolean }
/** Describes the existing controls; this module never changes input or combat. */
export function attackCapability(hero:CharacterId, equipment:PowerupId, device:InputDeviceKind):AttackCapability {
  const fire=device==='keyboard'?'SPACE / C':device==='gamepad'?'X / RT':'FIRE';
  const hit=device==='keyboard'?'SPACE / C':device==='gamepad'?'X / RT':'HIT';
  if(hero==='killer_klause')return {id:'presents',primary:device==='keyboard'?'SPACE: THREE-HIT COMBO · C: PRESENTS':device==='gamepad'?'X / RT: PRESENTS':'HIT: COMBO · FIRE: PRESENTS',charge:false,aim:false,ranged:true};
  if(hero==='turkey_king')return {id:'turkey',primary:device==='keyboard'?'SPACE: STAFF · C: TURKEY TOSS':device==='gamepad'?'X / RT: TURKEY TOSS':'HIT: STAFF · TOSS: TURKEY',charge:false,aim:false,ranged:true};
  const cannon=hero==='killer_kai'&&(equipment==='hands'||equipment==='blaster');
  if(equipment==='blaster'||cannon)return {id:cannon?'cannon':'blaster',primary:`${fire}: ${cannon?'ARM CANNON':'FIRE'} · HOLD, RELEASE: CHARGE`,charge:true,aim:true,ranged:true};
  if(equipment==='frost')return {id:'frost',primary:`${fire}: FROST SHOT`,charge:false,aim:false,ranged:true};
  if(equipment==='sword')return {id:'sword',primary:`${hit}: SWORD / FIRE BLADE`,charge:false,aim:false,ranged:true};
  if(equipment==='ember'||equipment==='storm')return {id:equipment,primary:`${hit}: ${equipment==='ember'?'FIRE DASH':'SHOCK PULSE'}`,charge:false,aim:false,ranged:false};
  if(hero==='shadow_kid')return {id:'holes',primary:`${hit}: THROW BLACK HOLES`,charge:false,aim:false,ranged:true};
  return {id:'melee',primary:`${hit}: ${hero==='elytron'?'ELECTRIC PUNCH':'MELEE COMBO'}`,charge:false,aim:false,ranged:false};
}
export interface HintContext {
  hero:CharacterId; equipment:PowerupId; device:InputDeviceKind; level:number;
  x:number; now:number; attacks:number; shots:number; grenades:number; special:boolean;
  airborne:boolean; doubleJumps:number; slams:number; objective:boolean;
  winch?:{id:string;x:number;y:number};
}
export interface ContextHint {id:string;text:string}
export class ControlHintModel {
  private learned=new Set<string>();
  private lastCapability='';
  private lastAttacks=0;
  private lastShots=0;
  private changedAt=-9999;
  private jumped=false;
  update(s:HintContext):ContextHint|null {
    const cap=attackCapability(s.hero,s.equipment,s.device);
    const key='primary:'+cap.id;
    if(this.lastCapability!==cap.id){this.lastCapability=cap.id;this.lastAttacks=s.attacks;this.lastShots=s.shots;this.changedAt=s.now;}
    if(s.attacks>this.lastAttacks||s.shots>this.lastShots)this.learned.add(key);
    this.jumped ||= s.airborne;
    if(s.objective)return null;
    if(s.winch){
      if((s.equipment==='ember'||s.equipment==='storm')&&s.hero!=='killer_klause'&&s.hero!=='turkey_king'&&s.hero!=='killer_kai')
        return {id:'winch:'+s.winch.id,text:'LOWER THE BRIDGE · FIND A BLASTER, FROST GAUNTLET OR SWORD TO HIT THE WINCH'};
      const action=s.device==='keyboard'?(s.hero==='killer_klause'?'C: PRESENTS':cap.ranged?'SPACE / C: FIRE':'SPACE / C: STRIKE'):s.device==='gamepad'?'X / RT':s.hero==='killer_klause'?'FIRE':cap.ranged?'FIRE':'HIT';
      const aim=cap.aim?(s.device==='keyboard'?' · W: UP / W + DIRECTION: DIAGONAL':s.device==='gamepad'?' · STICK UP: AIM':' · HOLD UP + FIRE IN AIR'):'';
      return {id:'winch:'+s.winch.id,text:`LOWER THE BRIDGE · JUMP + ${action} AT THE WINCH${aim}`};
    }
    if(!this.learned.has(key)&&(s.level===1&&s.x<640||s.now-this.changedAt<4200))return {id:key,text:cap.primary};
    if(s.level!==1)return null;
    const jump=s.device==='keyboard'?'Z / ↑':s.device==='gamepad'?'A':'JUMP';
    if(s.x>=580&&s.x<1180){
      if(!this.jumped)return {id:'jump',text:`${jump}: JUMP`};
      if(!s.doubleJumps)return {id:'double-jump',text:`PRESS ${jump} AGAIN IN THE AIR: DOUBLE JUMP`};
      if(!s.slams)return {id:'slam',text:`THIRD ${jump} PRESS: GROUND SLAM`};
    }
    if(s.x>=1680&&s.x<2500&&!s.grenades)return {id:'grenade',text:s.device==='keyboard'?'G / E: TOSS INK GRENADE':s.device==='gamepad'?'B / RB: TOSS INK GRENADE':'BOMB: TOSS INK GRENADE'};
    if(s.x>=2600&&s.x<3300&&!s.special)return {id:'special',text:s.device==='keyboard'?'X: SIGNATURE SPECIAL':s.device==='gamepad'?'Y / LB: SIGNATURE SPECIAL':'SP: SIGNATURE SPECIAL'};
    return null;
  }
}
