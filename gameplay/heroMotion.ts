import type Phaser from 'phaser';
import type {CharacterId} from '../types';
import type {PowerupId} from './powerups';
import manifest from './heroMotion.generated.json';

export type MotionAction='run'|'idle'|'jump'|'start'|'stop'|'land'|'flipEntry';
export interface MotionAsset {
  hero:string;family:string;texture:string;url:string;sourceHeight:number;baseline:number;cell:number;
  distancePerFrame:number;actions:Partial<Record<MotionAction,number[]>>;
  attachments:Record<string,{muzzle?:number[];hand?:number[];eye?:number[]}>;
}
export const MOTION_ASSETS=(manifest as {assets:Record<string,MotionAsset>}).assets;
export const motionAsset=(hero:string,family:string)=>MOTION_ASSETS[hero+'-'+(hero==='xgod'&&['ember','storm'].includes(family)?'hands':family)];
const motionTextures=new Map(Object.values(MOTION_ASSETS).map(a=>[a.texture,a]));
export const motionTexture=(texture:string)=>motionTextures.get(texture);
const requestedMotion=new WeakMap<Phaser.Loader.LoaderPlugin,Set<string>>();
function queueMotion(loader:Phaser.Loader.LoaderPlugin,asset:MotionAsset){
  let requested=requestedMotion.get(loader);
  if(!requested){requested=new Set();requestedMotion.set(loader,requested);}
  if(requested.has(asset.texture))return;
  requested.add(asset.texture);
  loader.multiatlas(asset.texture,asset.url,'/characters/motion-polish-v1/');
}
export function loadHeroMotion(loader:Phaser.Loader.LoaderPlugin,hero:string,family?:string){
  for(const asset of Object.values(MOTION_ASSETS))if(asset.hero===hero&&(!family||asset===motionAsset(hero,family)))queueMotion(loader,asset);
}
/** Keep the existing art usable while a newly equipped/aimed family loads once. */
export function ensureHeroMotion(scene:Phaser.Scene,asset:MotionAsset){
  if(scene.textures.exists(asset.texture))return;
  queueMotion(scene.load,asset);
  if(!scene.load.isLoading())scene.load.start();
}
export function motionAttachment(sprite:Phaser.GameObjects.Sprite,field:'muzzle'|'hand'|'eye'){
  const asset=motionTexture(sprite.texture.key),point=asset?.attachments[String(sprite.frame.name)]?.[field];
  if(!asset||!point)return null;
  const flip=sprite.flipX?-1:1,dx=(point[0]-asset.cell/2)*sprite.scaleX*flip,dy=(point[1]-asset.baseline)*sprite.scaleY;
  return {x:sprite.x+dx*Math.cos(sprite.rotation)-dy*Math.sin(sprite.rotation),y:sprite.y+dx*Math.sin(sprite.rotation)+dy*Math.cos(sprite.rotation)};
}
// Flight and contact drawings are nearly identical at the half-cycle seams.
// Give the passing leg more time, with a slight rise at toe-off. Offsets are
// in sheet pixels so feet and attachments share the same calibrated origin.
const xgodStep = [
  { end: .26, lift: 0 }, { end: .56, lift: 0 }, { end: .86, lift: 5 }, { end: 1, lift: 10 },
];
export function xgodRunPose(distance: number, unarmed: boolean, reduced: boolean) {
  const step = distance / (unarmed ? 136 : 108);
  const phase = step % 1;
  const index = xgodStep.findIndex(pose => phase < pose.end) + (Math.floor(step) % 2) * 4;
  return { frame: index, lift: reduced ? 0 : xgodStep[index % 4].lift };
}

export interface MotionInput {
  hero:CharacterId;equipment:PowerupId;arm:boolean;aim:string;now:number;delta:number;grounded:boolean;
  vx:number;vy:number;facing:number;crouching:boolean;blocked:boolean;skidding:boolean;firing:boolean;reducedMotion?:boolean;distance?:number;
}
/** Selects presentation only. Physics and authoritative attack clocks stay in the engine. */
export class HeroMotion {
  private previousGrounded=true;
  private previousMoving=false;
  private previousFacing=1;
  private startAt=-9999;
  private stopAt=-9999;
  private landAt=-9999;
  private jumpAt=-9999;
  private landingFrame=50;
  private stride=0;
  private lastNow=-9999;
  private appliedDelta=0;
  private appliedDistance=0;
  private current:{texture:string;frame:number;action:MotionAction}|null=null;
  select(s:MotionInput){
    let family:string=s.hero==='killer_klause'?'launcher':s.hero==='killer_kai'?(s.equipment==='sword'?'sword':'cannon'):s.equipment;
    if(s.hero==='xgod'&&s.arm)family='arm';
    if(s.hero==='xgod'&&!s.arm&&s.equipment==='blaster'&&s.aim!=='forward')family=s.aim;
    const asset=motionAsset(s.hero,family),moving=Math.abs(s.vx)>18;
    // A second visual pass during shot creation must not advance the stride twice.
    if(s.now!==this.lastNow){
      if(!s.grounded&&this.previousGrounded)this.jumpAt=s.now;
      if(s.grounded&&!this.previousGrounded) {
        this.landAt=s.now;
        this.landingFrame=s.hero==='xgod' && moving ? 24 : 50;
      }
      if(moving&&!this.previousMoving) {
        this.startAt=s.now;
        if(s.hero==='xgod')this.stopAt=-9999;
      }
      if(s.hero==='xgod' && (!moving || !s.grounded))this.stride=0;
      if(s.grounded&&moving&&this.previousFacing!==s.facing && (s.hero!=='xgod'||this.previousMoving))this.stopAt=s.now;
      else if(!moving&&this.previousMoving)this.stopAt=s.now;
      this.appliedDelta=0;
      this.appliedDistance=0;
      this.previousGrounded=s.grounded;this.previousMoving=moving;this.previousFacing=s.facing;this.lastNow=s.now;
    }
    if(s.grounded&&moving){
      this.stride+=s.distance===undefined?Math.abs(s.vx)*Math.max(0,s.delta-this.appliedDelta)/1000:Math.max(0,s.distance-this.appliedDistance);
      this.appliedDistance=Math.max(this.appliedDistance,s.distance??0);
    }
    this.appliedDelta=Math.max(this.appliedDelta,s.delta);
    this.current=null;
    if(!asset||s.blocked||s.crouching)return null;
    // Compress the landing at speed. A full standing recovery slides across the floor.
    const landingFrame = this.landingFrame;
    let action:MotionAction;
    if(!s.grounded)action='jump';
    else if(s.now-this.landAt<landingFrame*3)action='land';
    else if(s.skidding||s.now-this.stopAt<90)action='stop';
    else if(moving&&s.now-this.startAt<80)action='start';
    else action=moving?'run':'idle';
    // Keep successful existing run/jump/idle families when the new set only adds transitions.
    const frames=asset.actions[action];if(!frames?.length)return null;
    const index=action==='run'?Math.floor(this.stride/asset.distancePerFrame)%frames.length
      :action==='idle'?(s.reducedMotion?0:Math.floor(s.now/220)%frames.length)
      :action==='jump'?(s.now-this.jumpAt<55?0:s.vy< -180?1:s.vy<150?2:3)
      :Math.floor((s.now-(action==='land'?this.landAt:action==='start'?this.startAt:this.stopAt))/(action==='land'?landingFrame:45));
    this.current={texture:asset.texture,frame:frames[Math.min(frames.length-1,Math.max(0,index))],action};
    return {...this.current,asset};
  }
  reset(){this.previousGrounded=true;this.previousMoving=false;this.startAt=this.stopAt=this.landAt=this.jumpAt=-9999;this.stride=0;this.current=null;this.lastNow=-9999;this.appliedDelta=0;this.appliedDistance=0;}
  read(){return this.current;}
}
