import Phaser from 'phaser';
import {inkColor,type CosmeticLoadout} from './shopCatalog';
import {kaiArtKey,kaiEffectKey} from './kaiWorkshopArt';
import {playKaiEffect} from './kaiWorkshopRuntime';

type Pulse={x:number;y:number;at:number;duration:number;kind:'muzzle'|'hit'|'slam';strong:boolean;color:number};
/** One additive ink layer, short-lived pulses, and capped visual-only hit silhouettes. */
export class CombatEffects{
  private glow:Phaser.GameObjects.Graphics;
  private ink:Phaser.GameObjects.Graphics;
  private pulses:Pulse[]=[];
  private silhouettes=new Set<Phaser.GameObjects.Sprite>();
  private reduced=matchMedia('(prefers-reduced-motion: reduce)');
  private muzzles=0;private hits=0;private landings=0;private trails=0;
  private shotArt=new Map<Phaser.Physics.Arcade.Sprite,{art:Phaser.GameObjects.Sprite;alpha:number}>();
  private trailArt=new Map<Phaser.Physics.Arcade.Sprite,Phaser.GameObjects.Sprite>();
  private hiddenSnowballs=new Map<Phaser.Physics.Arcade.Sprite,number>();
  private snowballFrames=0;
  constructor(private scene:Phaser.Scene,private style:()=>CosmeticLoadout){
    this.glow=scene.add.graphics().setDepth(23).setBlendMode(Phaser.BlendModes.ADD);
    this.ink=scene.add.graphics().setDepth(24);
  }
  private pulse(kind:Pulse['kind'],x:number,y:number,strong:boolean,color:number){
    this.pulses.push({kind,x,y,strong,color,at:this.scene.time.now,duration:kind==='slam'?360:kind==='hit'?210:125});
    if(this.pulses.length>32)this.pulses.shift();
    if(this.style().burst==='prism'&&(kind==='slam'||kind==='hit'&&strong))playKaiEffect(this.scene,'prism',x,y,kind==='slam'?260:125,kind==='slam'?140:105,false,this.reduced.matches);
  }
  muzzle(x:number,y:number,charged:boolean){this.muzzles++;this.pulse('muzzle',x,y,charged,inkColor(this.style(),charged));}
  hit(source:Phaser.GameObjects.Sprite,x:number,y:number,strong:boolean){
    this.hits++;const color=inkColor(this.style(),strong);this.pulse('hit',x,y,strong,color);
    if(!source.active||!source.visible||this.silhouettes.size>=8)return;
    const flash=this.scene.add.sprite(source.x,source.y,source.texture.key,source.frame.name)
      .setOrigin(source.originX,source.originY).setScale(source.scaleX,source.scaleY).setFlipX(source.flipX)
      .setAngle(source.angle).setDepth(source.depth+1).setTintFill(strong?0xfff4d0:color).setAlpha(this.reduced.matches?.28:.6);
    this.silhouettes.add(flash);
    this.scene.tweens.add({targets:flash,alpha:0,duration:this.reduced.matches?55:95,onComplete:()=>{this.silhouettes.delete(flash);flash.destroy();}});
  }
  landing(x:number,y:number){this.landings++;this.pulse('slam',x,y,true,0xffd17c);}
  tick(projectiles:Phaser.Physics.Arcade.Group){
    const g=this.glow,ink=this.ink,now=this.scene.time.now,style=this.style(),reduced=this.reduced.matches;
    g.clear();ink.clear();this.trails=0;
    for(const [shot,entry] of this.shotArt)if(!shot.active||!['arctic','rose','peppermint-ink'].includes(style.ink)){
      if(shot.active)shot.setAlpha(entry.alpha);entry.art.destroy();this.shotArt.delete(shot);
    }
    for(const [shot,alpha] of this.hiddenSnowballs)if(!shot.active||style.ink!=='snowball-rounds'){
      if(shot.active)shot.setAlpha(alpha);this.hiddenSnowballs.delete(shot);
    }
    for(const [shot,art] of this.trailArt)if(!shot.active||style.trail==='classic'){art.destroy();this.trailArt.delete(shot);}
    for(const child of projectiles.getChildren()){
      const p=child as Phaser.Physics.Arcade.Sprite;if(!p.active||!p.getData('inkShot'))continue;
      this.trails++;
      const body=p.body as Phaser.Physics.Arcade.Body,speed=body.velocity.length();if(speed<1)continue;
      const dx=body.velocity.x/speed,dy=body.velocity.y/speed,charged=Boolean(p.getData('chargedShot')),color=inkColor(style,charged);
      // Separate art follows the existing projectile; its collision body stays intact.
      if(style.ink==='snowball-rounds'&&!p.getData('shatterShard')){
        if(!this.hiddenSnowballs.has(p)){this.hiddenSnowballs.set(p,p.alpha);p.setAlpha(0);}
        this.snowballFrames++;
        const r=charged?16:9.5,spin=now*.018+p.x*.012;
        g.fillStyle(0xbae6fd,.28).fillCircle(p.x,p.y,r*1.55);
        ink.fillStyle(0xcffafe,.96).fillCircle(p.x,p.y,r);
        ink.fillStyle(0xffffff,.98).fillCircle(p.x-dx*r*.2,p.y-dy*r*.2-r*.16,r*.76);
        ink.lineStyle(2.5,0x1e293b,.92).strokeCircle(p.x,p.y,r);
        ink.fillStyle(0x7dd3fc,.85).fillCircle(p.x+Math.cos(spin)*r*.38,p.y+Math.sin(spin)*r*.38,charged?2.8:1.9)
          .fillCircle(p.x+Math.cos(spin+2.2)*r*.44,p.y+Math.sin(spin+2.2)*r*.44,charged?2.4:1.6);
        if(!reduced)for(let i=1;i<=3;i++){
          const px=p.x-dx*i*(charged?14:10),py=p.y-dy*i*(charged?14:10)+Math.sin(now*.02+i)*2;
          ink.fillStyle(0xffffff,.76-i*.18).fillCircle(px,py,(charged?5.5:3.8)-i*.7);
        }
      }else if(style.ink!=='classic'&&this.scene.anims.exists(kaiEffectKey(style.ink))){
        let entry=this.shotArt.get(p);
        if(!entry){const art=this.scene.add.sprite(p.x,p.y,kaiArtKey(style.ink),4).setDepth(p.depth+.01);entry={art,alpha:p.alpha};this.shotArt.set(p,entry);p.setAlpha(0);if(!reduced)art.play({key:kaiEffectKey(style.ink),repeat:-1});}
        entry.art.setPosition(p.x,p.y).setRotation(Math.atan2(dy,dx)).setDisplaySize(p.displayWidth*1.4,p.displayWidth*1.4);
      }
      if(p.getData('shatterShard')){
        const ang=Math.atan2(dy,dx),tipX=p.x+Math.cos(ang)*11,tipY=p.y+Math.sin(ang)*11,tailX=p.x-Math.cos(ang)*9,tailY=p.y-Math.sin(ang)*9;
        const perpX=-Math.sin(ang)*4.5,perpY=Math.cos(ang)*4.5;
        g.fillStyle(0x7dd3fc,.34).fillCircle(p.x,p.y,11);
        ink.fillStyle(0xe0f2fe,.96).fillTriangle(tipX,tipY,tailX+perpX,tailY+perpY,tailX-perpX,tailY-perpY);
        ink.lineStyle(1.8,0x0369a1,.9).strokeTriangle(tipX,tipY,tailX+perpX,tailY+perpY,tailX-perpX,tailY-perpY);
      }
      const generatedTrail=style.trail!=='classic'&&this.scene.anims.exists(kaiEffectKey(style.trail));
      if(generatedTrail&&style.trail!=='classic'){
        let art=this.trailArt.get(p);
        if(!art){art=this.scene.add.sprite(p.x,p.y,kaiArtKey(style.trail),4).setDepth(p.depth-.01);this.trailArt.set(p,art);if(!reduced)art.play({key:kaiEffectKey(style.trail),repeat:-1});}
        art.setPosition(p.x-dx*35,p.y-dy*35).setRotation(Math.atan2(dy,dx)).setDisplaySize(reduced?50:90,reduced?50:90);
      }
      const length=reduced?18:style.trail==='classic'?27:68;
      g.fillStyle(color,.11).fillEllipse(p.x,p.y,p.getData('chargedShot')?82:44,p.getData('chargedShot')?51:28)
        .lineStyle(style.trail==='classic'?3:2,color,.35).lineBetween(p.x-dx*length,p.y-dy*length,p.x,p.y);
      if(style.trail!=='classic'&&!generatedTrail)for(let i=1;i<=3;i++){
        const x=p.x-dx*i*length/3,y=p.y-dy*i*length/3,r=style.trail==='starlight'||style.trail==='sleighbell-trail'?4:2;
        const dotColor=style.trail==='sleighbell-trail'?(i%2===0?0xffe07d:0xcffafe):color;
        g.fillStyle(dotColor,.78-i*.13).fillCircle(x,y,style.trail==='chalk'||style.trail==='sleighbell-trail'?r:1.5);
        if(style.trail==='starlight'||style.trail==='sleighbell-trail'){
          ink.lineStyle(2,dotColor,.82-i*.12).lineBetween(x-r,y,x+r,y).lineBetween(x,y-r,x,y+r);
        }
      }
    }
    this.pulses=this.pulses.filter(p=>now-p.at<p.duration);
    for(const p of this.pulses){
      const t=Phaser.Math.Clamp((now-p.at)/p.duration,0,1),fade=1-t;
      const prism=style.burst==='prism'&&(p.kind==='slam'||p.kind==='hit'&&p.strong);
      const aurora=style.burst==='aurora-burst'&&(p.kind==='slam'||p.kind==='hit'&&p.strong);
      if(prism&&this.scene.anims.exists(kaiEffectKey('prism')))continue;
      const colors=aurora?[0x34d399,0xfb7185,0xfde047]:prism?[0x75eaff,0xff87c7,0xffd77b]:[p.color];
      const radius=p.kind==='slam'?(reduced?40:18+t*105):p.kind==='muzzle'?(p.strong?32:15):p.strong?25:12;
      colors.forEach((color,i)=>{
        const r=radius+i*7;
        g.fillStyle(color,(p.kind==='muzzle'?.22:.10)*fade).fillEllipse(p.x,p.y,r*2.6,r*(p.kind==='slam'?.9:2));
        if(p.kind==='slam')ink.lineStyle(3,color,.8*fade).strokeEllipse(p.x,p.y-2,r*2,r*.48);
        else if(p.kind==='hit')ink.lineStyle(2,color,.8*fade).strokeCircle(p.x,p.y,r*(reduced?1:.5+t*.7));
      });
      if(p.kind!=='muzzle'&&!reduced)for(let i=0;i<(p.strong?6:3);i++){
        const a=i*Math.PI*2/(p.strong?6:3),r=(p.kind==='slam'?35:12)+t*(p.kind==='slam'?60:25);
        ink.lineStyle(2,colors[i%colors.length],fade).lineBetween(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r*(p.kind==='slam'?.3:1),
          p.x+Math.cos(a)*(r+7),p.y+Math.sin(a)*(r+7)*(p.kind==='slam'?.3:1));
      }
    }
  }
  read(){return {muzzles:this.muzzles,hits:this.hits,landings:this.landings,activeTrails:this.trails,generatedShots:this.shotArt.size,generatedTrails:this.trailArt.size,snowballFrames:this.snowballFrames,style:this.style(),reducedMotion:this.reduced.matches};}
  clear(){this.glow.clear();this.ink.clear();this.pulses=[];for(const [shot,entry] of this.shotArt){if(shot.active)shot.setAlpha(entry.alpha);entry.art.destroy();}this.shotArt.clear();for(const [shot,alpha] of this.hiddenSnowballs){if(shot.active)shot.setAlpha(alpha);}this.hiddenSnowballs.clear();this.trailArt.forEach(s=>s.destroy());this.trailArt.clear();}
  destroy(){this.clear();this.silhouettes.forEach(s=>s.destroy());this.silhouettes.clear();this.glow.destroy();this.ink.destroy();}
}
