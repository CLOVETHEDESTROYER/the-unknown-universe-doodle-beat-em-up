import Phaser from 'phaser';
import {GUN_UPGRADES} from './gunUpgrades';
import type {GunUpgradeId} from './gunUpgrades';

export const GUN_BOLT_TEXTURES: Record<GunUpgradeId, string> = {
  rapid: 'ms_bolt_rapid',
  fan: 'ms_bolt_fan',
  homing: 'ms_bolt_homing'
};

export const GUN_CALLOUTS: Record<GunUpgradeId, string> = {
  rapid: 'HEAVY BLASTER!',
  fan: 'SPREAD SHOT!',
  homing: 'HEAT SEEKERS!'
};

export function makeGunUpgradeTextures(scene:Phaser.Scene){
  for(const mode of Object.keys(GUN_UPGRADES) as GunUpgradeId[]){
    const key='gun_upgrade_'+mode;
    if(!scene.textures.exists(key)){
      const g=scene.make.graphics({x:0,y:0}),color=GUN_UPGRADES[mode].color;
      g.fillStyle(0x21182d,1).fillRoundedRect(8,8,80,80,18).lineStyle(5,color,1).strokeRoundedRect(8,8,80,80,18);
      g.lineStyle(5,0xfff3d9,1);
      if(mode==='rapid')for(let i=0;i<3;i++){
        const y=29+i*19;g.lineBetween(21,y,40,y).fillStyle(color,1).fillRoundedRect(48,y-5,24,10,5);
      }
      if(mode==='fan')for(const a of [-.65,0,.65]){
        const x=24+Math.cos(a)*48,y=48+Math.sin(a)*48;
        g.lineBetween(24,48,x,y).fillStyle(color,1).fillCircle(x,y,6);
      }
      if(mode==='homing')g.strokeCircle(52,44,20).lineBetween(52,15,52,30).lineBetween(52,58,52,75)
        .lineBetween(22,44,38,44).lineBetween(66,44,81,44).fillStyle(color,1).fillTriangle(23,69,40,54,43,72);
      g.generateTexture(key,96,96);g.destroy();
    }
  }

  // Distinct inked heavy-weapon projectile textures
  if(!scene.textures.exists(GUN_BOLT_TEXTURES.rapid)){
    const g=scene.make.graphics({x:0,y:0});
    g.fillStyle(0x1f1629,1).fillRoundedRect(2,2,42,12,6);
    g.fillStyle(0xffc93c,1).fillRoundedRect(5,4,36,8,4);
    g.fillStyle(0xfffbeb,1).fillRoundedRect(14,6,22,4,2);
    g.generateTexture(GUN_BOLT_TEXTURES.rapid,46,16);
    g.destroy();
  }
  if(!scene.textures.exists(GUN_BOLT_TEXTURES.fan)){
    const g=scene.make.graphics({x:0,y:0});
    g.fillStyle(0x1f1629,1).fillCircle(12,12,11);
    g.fillStyle(0xff7b29,1).fillCircle(12,12,8.5);
    g.fillStyle(0xffe97d,1).fillCircle(13,11,4.5);
    g.fillStyle(0xffffff,1).fillCircle(14,10,2);
    g.generateTexture(GUN_BOLT_TEXTURES.fan,24,24);
    g.destroy();
  }
  if(!scene.textures.exists(GUN_BOLT_TEXTURES.homing)){
    const g=scene.make.graphics({x:0,y:0});
    // Hand-drawn miniature seeker rocket
    g.fillStyle(0x1b1526,1)
      .fillTriangle(3,3,13,10,3,17)
      .fillRoundedRect(9,4,22,12,5)
      .fillTriangle(29,4,40,10,29,16);
    g.fillStyle(0x38bdf8,1).fillRoundedRect(11,6,18,8,3);
    g.fillStyle(0xfef08a,1).fillTriangle(28,6,37,10,28,14);
    g.fillStyle(0xf97316,1).fillCircle(7,10,3.5);
    g.generateTexture(GUN_BOLT_TEXTURES.homing,42,20);
    g.destroy();
  }
}

export function steerGunSeekers(projectiles:Phaser.Physics.Arcade.Group,enemies:Phaser.Physics.Arcade.Group,delta:number){
  for(const shot of [...projectiles.getChildren()] as Phaser.Physics.Arcade.Sprite[]){
    if(!shot.active||!shot.body||shot.getData('gunUpgrade')!=='homing')continue;
    const body=shot.body as Phaser.Physics.Arcade.Body;
    let target=shot.getData('gunTarget') as Phaser.Physics.Arcade.Sprite|undefined;
    if(!target?.active||!target.body||Number(target.getData('hp'))<=0){
      const direction=Number(shot.getData('gunDirection'))||1;
      const candidates=(enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])
        .filter(e=>e.active&&e.body&&Number(e.getData('hp'))>0&&Phaser.Math.Distance.Between(shot.x,shot.y,e.x,e.y)<920);
      // Prefer forward enemies first, falling back to any nearby aerial/watchtower threat
      const forward=candidates.filter(e=>direction*(e.x-shot.x)>-60);
      const pool=forward.length?forward:candidates;
      target=pool.sort((a,b)=>Phaser.Math.Distance.Between(shot.x,shot.y,a.x,a.y)-Phaser.Math.Distance.Between(shot.x,shot.y,b.x,b.y))[0];
      shot.setData('gunTarget',target);
    }
    if(!target||!target.active||!target.body)continue;
    const b=target.body as Phaser.Physics.Arcade.Body;
    const desired=Math.atan2(b.center.y-shot.y,b.center.x-shot.x),angle=Math.atan2(body.velocity.y,body.velocity.x);
    const turn=Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(desired-angle),-5.2*Math.min(delta,50)/1000,5.2*Math.min(delta,50)/1000);
    const next=angle+turn,speed=GUN_UPGRADES.homing.speed;
    shot.setVelocity(Math.cos(next)*speed,Math.sin(next)*speed).setRotation(next);
  }
}
