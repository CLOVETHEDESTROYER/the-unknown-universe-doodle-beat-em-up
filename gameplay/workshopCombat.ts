import Phaser from 'phaser';
import {playSfx} from '../audio/gameAudio';
import {CHARGED_BOLT_TEXTURE} from './chargedBlasterEffects';
import {SPECIALS, type BuddyId, type SpecialId} from './shopCatalog';
import {buddyFrame,kaiArtKey} from './kaiWorkshopArt';
import {playKaiEffect} from './kaiWorkshopRuntime';
import {
  FROSTY_RECHARGE_MS,
  FROSTY_SHIELD_MS,
  frostyRechargeRemainingMs,
  frostyShieldRemainingMs,
  isFrostyShieldActive,
  isNewBuddy,
  newBuddyState,
  updateBuddyHelp,
} from './buddyAbilities';

type Actor = Phaser.Physics.Arcade.Sprite;
type Body = Phaser.Physics.Arcade.Body;

interface Hooks {
  player:Actor;
  enemies:Phaser.Physics.Arcade.Group;
  projectiles:Phaser.Physics.Arcade.Group;
  facing:()=>number;
  damage:(enemy:Actor,damage:number)=>boolean;
  clearLine:(enemy:Actor)=>boolean;
  heal:(amount:number)=>number;
  repair:()=>boolean;
  magnet:()=>void;
}

export class WorkshopCombat {
  get buddyVisual(){return {x:this.buddyArt.x,y:this.buddyArt.y,visible:this.buddyArt.visible};}
  private readonly buddyArt:Phaser.GameObjects.Sprite;
  private readonly snowAura:Phaser.GameObjects.Graphics;
  private assistAt=-9999;
  private readonly reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  private nextSpecial=0;
  private nextAssist=0;
  private uses=0;
  private assists=0;
  private help=newBuddyState();
  private kills=0;
  private buddy:BuddyId|'classic'='classic';
  constructor(private readonly scene:Phaser.Scene,private readonly hooks:Hooks){
    this.buddyArt=scene.add.sprite(0,0,'__DEFAULT').setDepth(19).setVisible(false).setDisplaySize(62,62);
    this.snowAura=scene.add.graphics().setDepth(24);
  }

  isSnowProtected(now=this.scene.time.now):boolean {
    return isFrostyShieldActive(this.help,this.buddy,now);
  }

  private bolt(x:number,y:number,angle:number,speed:number,damage:number,color:number,size:number,pierces=1) {
    const shot=this.hooks.projectiles.create(x,y,CHARGED_BOLT_TEXTURE) as Actor;
    shot.setDisplaySize(size,size*.55).setTint(color).setRotation(angle).setDepth(22)
      .setVelocity(Math.cos(angle)*speed,Math.sin(angle)*speed)
      .setData('damage',damage).setData('workshopShot',true)
      .setData('companionPierces',pierces).setData('companionTargets',new Set<Actor>())
      .setData('companionShotExpiresAt',this.scene.time.now+1300);
    (shot.body as Body).setAllowGravity(false).setSize(shot.width*.76,shot.height*.65,true);
  }

  private pulse(x:number,y:number,width:number,height:number,color:number) {
    const ring=this.scene.add.ellipse(x,y,width,height,color,.15).setStrokeStyle(3,color,.95).setDepth(23);
    this.scene.tweens.add({targets:ring,alpha:0,scale:this.reducedMotion.matches?1:1.23,duration:330,onComplete:()=>ring.destroy()});
  }

  trigger(id:SpecialId) {
    const now=this.scene.time.now;
    if(now<this.nextSpecial)return;
    const spec=SPECIALS[id], body=this.hooks.player.body as Body, direction=this.hooks.facing();
    const {x,y}=body.center;
    this.nextSpecial=now+spec.cooldown;
    this.uses++;
    if(id==='blizzard-burst'){
      for(const offset of [-.34,-.17,0,.17,.34]){
        this.bolt(x+direction*18,y,(direction<0?Math.PI:0)+offset,540,3,spec.color,44,1);
      }
      this.pulse(x+direction*28,y,74,58,spec.color);
      playSfx('blasterChargeFire');
      return;
    }
    if(id==='north-star-beam'){
      this.bolt(x+direction*22,y,direction<0?Math.PI:0,880,7,spec.color,94,4);
      const beamCorridor=new Phaser.Geom.Rectangle(direction>0?x:x-260,y-45,260,90);
      for(const object of [...this.hooks.projectiles.getChildren()]){
        const shot=object as Actor;
        if(shot.active&&shot.getData('enemyProjectile')&&beamCorridor.contains(shot.x,shot.y))shot.destroy();
      }
      this.pulse(x+direction*55,y,140,56,spec.color);
      playSfx('blasterChargeFire');
      return;
    }
    if(id==='ink-fan'||id==='rail-pulse'){
      const rail=id==='rail-pulse';
      for(const offset of rail?[0]:[-.26,0,.26]){
        this.bolt(x+direction*18,y,(direction<0?Math.PI:0)+offset,rail?820:520,rail?6:3,spec.color,rail?88:47,rail?3:1);
      }
      if(!playKaiEffect(this.scene,id,x+direction*(rail?100:75),y,rail?240:190,rail?110:155,direction<0,this.reducedMotion.matches))this.pulse(x+direction*26,y,48,38,spec.color);
      playSfx('blasterChargeFire');
      return;
    }
    const isNet=id==='static-net';
    const effectX=x+(isNet?direction*135:0);
    const area=new Phaser.Geom.Ellipse(effectX,y,isNet?300:270,isNet?143:195);
    for(const object of [...this.hooks.enemies.getChildren()]){
      const enemy=object as Actor;
      if(!enemy.active||!enemy.body?.enable||!this.hooks.clearLine(enemy))continue;
      const target=(enemy.body as Body).center;
      if(area.contains(target.x,target.y))this.hooks.damage(enemy,isNet?4:5);
    }
    for(const object of [...this.hooks.projectiles.getChildren()]){
      const shot=object as Actor;
      if(shot.active&&shot.getData('enemyProjectile')&&area.contains(shot.x,shot.y))shot.destroy();
    }
    if(!playKaiEffect(this.scene,id,effectX,y,area.width*1.15,area.height*1.15,direction<0,this.reducedMotion.matches))this.pulse(effectX,y,area.width,area.height,spec.color);
    playSfx(isNet?'storm':'slamCharge');
  }

  private drawSnowAura(cx:number,cy:number,now:number){
    const g=this.snowAura;
    const shieldLeft=frostyShieldRemainingMs(this.help,this.buddy,now);
    if(shieldLeft>0){
      const ratio=Phaser.Math.Clamp(shieldLeft/FROSTY_SHIELD_MS,0,1);
      const pulse=this.reducedMotion.matches?1:1+Math.sin(now/180)*.04;
      const rx=58*pulse,ry=68*pulse;
      g.fillStyle(0x9ef6ff,.14).fillEllipse(cx,cy,rx*2,ry*2);
      g.lineStyle(3,0xdffbff,.72).strokeEllipse(cx,cy,rx*2,ry*2);
      // Remaining 30s snow-shield arc around the hero
      g.lineStyle(3,0xfde047,.85).beginPath();
      g.arc(cx,cy,rx+7,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio,false);
      g.strokePath();
      const count=this.reducedMotion.matches?6:12;
      for(let i=0;i<count;i++){
        const speed=i%2===0?1/520:-1/680;
        const a=(i*Math.PI*2)/count+(this.reducedMotion.matches?0:now*speed);
        const orbitR=i%2===0?1:.72;
        const sx=cx+Math.cos(a)*rx*orbitR;
        const sy=cy+Math.sin(a)*ry*orbitR;
        const r=i%3===0?4.5:3;
        g.lineStyle(1.8,i%3===0?0xffffff:0x7dd3fc,.92);
        g.lineBetween(sx-r,sy,sx+r,sy);
        g.lineBetween(sx,sy-r,sx,sy+r);
        g.fillStyle(0xffffff,.95).fillCircle(sx,sy,1.5);
      }
      return;
    }
    const rechargeLeft=frostyRechargeRemainingMs(this.help,this.buddy,now);
    if(rechargeLeft>0&&this.buddyArt.visible){
      const progress=Phaser.Math.Clamp(1-rechargeLeft/FROSTY_RECHARGE_MS,0,1);
      g.lineStyle(2.5,0x7dd3fc,.55).beginPath();
      g.arc(this.buddyArt.x,this.buddyArt.y,30,-Math.PI/2,-Math.PI/2+Math.PI*2*progress,false);
      g.strokePath();
    }
  }

  updateBuddy(id:BuddyId|'classic',delta:number,assistance=true) {
    this.buddy=id;
    this.snowAura.clear();
    const player=this.hooks.player,art=this.buddyArt;
    if(id==='classic'||!player.active||!this.scene.textures.exists(kaiArtKey(id))){art.setVisible(false);return;}
    const now=this.scene.time.now,facing=this.hooks.facing(), body=player.body as Body;
    const flap=this.reducedMotion.matches?0:Math.sin(now/110);
    const groundedBuddy=id==='scribble-fox'||id==='chomp-chest';
    const x=player.x-facing*78,y=groundedBuddy?body.bottom-29:body.center.y-39+flap*5;
    const step=1-Math.exp(-delta/100);
    if(!art.visible||Phaser.Math.Distance.Between(x,y,art.x,art.y)>270)art.setPosition(x,y);
    else art.setPosition(Phaser.Math.Linear(art.x,x,step),Phaser.Math.Linear(art.y,y,step));
    const actionAt=isNewBuddy(id)?this.help.assistAt:this.assistAt;
    art.setTexture(kaiArtKey(id),buddyFrame(now,Math.abs(body.velocity.x)>12,now-actionAt<400?now-actionAt:-1,this.reducedMotion.matches))
      .setDisplaySize(62,62).setVisible(true).setFlipX(facing<0);
    if(!assistance)return;
    if(isNewBuddy(id)){
      const targets=this.hooks.enemies.getChildren().map(object=>object as Actor).filter(enemy=>enemy.active&&enemy.body?.enable&&this.hooks.clearLine(enemy)).map(enemy=>({
        x:(enemy.body as Body).center.x,y:(enemy.body as Body).center.y,hp:Number(enemy.getData('hp')),boss:enemy.getData('kind')==='boss',
        hit:(amount:number)=>this.hooks.damage(enemy,amount),
        slow:()=>{if(!enemy.active||!enemy.body)return;enemy.setData('frozenUntil',now+650);enemy.setVelocityX(0);},
      }));
      const shots=this.hooks.projectiles.getChildren().map(object=>object as Actor).filter(shot=>shot.active&&shot.body?.enable&&shot.getData('enemyProjectile')).map(shot=>({
        x:shot.x,y:shot.y,vx:(shot.body as Body).velocity.x,vy:(shot.body as Body).velocity.y,
        deflect:()=>{if(!shot.active||!shot.body)return;shot.setVelocity((shot.x<body.center.x?-1:1)*300,(shot.y<body.center.y?-1:1)*220);},
      }));
      const used=updateBuddyHelp(this.help,id,now,{x:body.center.x,y:body.center.y,targets,shots,kills:this.kills,heal:this.hooks.heal,repair:this.hooks.repair,magnet:this.hooks.magnet});
      if(used){
        const color=id==='frosty-flurry'?0x9ef6ff:id==='puddle'?0x8ee5b0:id==='orbit'?0xbd9cfa:id==='scribble-fox'?0xc5ec45:0xffce65;
        this.pulse(body.center.x,body.center.y,id==='rumble-puff'?370:id==='frosty-flurry'?165:95,id==='rumble-puff'?370:id==='frosty-flurry'?185:85,color);
        playSfx(id==='puddle'?'pickup':id==='orbit'||id==='frosty-flurry'?'shield':'powerup',{volume:.35});
        if(id==='scribble-fox'&&targets.length&&!this.reducedMotion.matches){this.scene.tweens.add({targets:art,x:targets[0].x,y:targets[0].y,duration:140,yoyo:true});}
      }
      if(id==='frosty-flurry')this.drawSnowAura(body.center.x,body.center.y,now);
      return;
    }
    if(now<this.nextAssist)return;
    if(id==='patch-beetle'){
      const inbound=this.hooks.projectiles.getChildren().find((object)=>{
        const shot=object as Actor;
        if(!shot.active||!shot.body?.enable||!shot.getData('enemyProjectile'))return false;
        const dx=body.center.x-shot.x,dy=body.center.y-shot.y,v=(shot.body as Body).velocity;
        return Math.abs(dx)<115&&Math.abs(dy)<body.height*.55&&dx*v.x+dy*v.y>0;
      }) as Actor|undefined;
      if(!inbound)return;
      this.pulse(inbound.x,inbound.y,48,48,0x7fe3cb);
      inbound.destroy();this.nextAssist=now+5500;
      playSfx('shield',{volume:.45});
    } else {
      const target=this.hooks.enemies.getChildren().find(object=>{
        const enemy=object as Actor;
        return enemy.active&&enemy.body?.enable&&Phaser.Math.Distance.Between(art.x,art.y,enemy.x,enemy.y)<330&&this.hooks.clearLine(enemy);
      }) as Actor|undefined;
      if(!target)return;
      const center=(target.body as Body).center;
      this.bolt(art.x,art.y,Phaser.Math.Angle.Between(art.x,art.y,center.x,center.y),370,2,0xffdc79,27);
      this.nextAssist=now+2300;
      playSfx('enemyLaser',{volume:.18,pitch:1.35});
    }
    this.assists++;
    this.assistAt=now;
  }
  read() {
    const now=this.scene.time.now;
    return {uses:this.uses,cooldownRemainingMs:this.cooldownRemainingMs,buddy:this.buddy,
      buddyVisible:this.buddyArt.visible,buddyTexture:this.buddyArt.texture.key,buddyFrame:this.buddyArt.frame.name,assists:this.assists+this.help.assists,
      snowShieldActive:this.isSnowProtected(now),
      snowShieldRemainingMs:frostyShieldRemainingMs(this.help,this.buddy,now),
      snowRechargeRemainingMs:frostyRechargeRemainingMs(this.help,this.buddy,now),
      buddyHelp:{...this.help}};
  }
  enemyDefeated(){this.kills++;}
  get cooldownRemainingMs(){return Math.max(0,this.nextSpecial-this.scene.time.now);}
}
