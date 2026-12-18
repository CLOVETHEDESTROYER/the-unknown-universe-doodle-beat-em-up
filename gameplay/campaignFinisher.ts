import Phaser from 'phaser';
import {isStageEnemy} from './uniqueEnemies';
import { playSfx } from '../audio/gameAudio';
import type { CharacterId } from '../types';

export const MELEE_TAP_MS = 160;
export const TAP_MELEE_REACH = 105;
export const KLAUSE_GRAB_REACH = 140;
export const FINISHER_POSE_MS = 220;
const FLIGHT_END = 410;
const LATERAL_END = 630;
const STICK_MS = 235;
const SLIDE_MS = 480;
const EFFECT_END = FLIGHT_END + STICK_MS + SLIDE_MS;
const FOLDER = '/characters/campaign-finishers-v1/';
const HEAVY = new Set(['giant', 'boiler', 'bellkeeper', 'mimic', 'pallbearer', 'slagvent']);
const ELIGIBLE = new Set(['walker', 'dasher', 'giant', 'spider', 'terror', 'bumper', 'tagger', 'bellkeeper', 'boiler', 'mantis', 'mimic']);

export function canLaunchEnemy(kind: string) {
  return ELIGIBLE.has(kind) || isStageEnemy(kind);
}

export function finisherArt(hero: CharacterId) {
  if (hero === 'xgod') return { key: 'campaign_finisher_xgod', file: FOLDER + 'xgod-grapple.webp', cell: 288, foot: 274, height: 210 };
  if (hero === 'killer_kai') return { key: 'campaign_finisher_kai', file: FOLDER + 'kai.webp', cell: 384, foot: 350, height: 222 };
  if (hero === 'killer_klause') return { key: 'campaign_finisher_klause', file: FOLDER + 'klause.webp', cell: 640, foot: 600, height: 405 };
  return { key: `campaign_finisher_${hero}`, file: `${FOLDER}${hero}.webp`, cell: 384, foot: 350, height: 222 };
}

export class CloseAttackInput {
  private age = 0;
  private mode: 'idle' | 'pending' | 'cannon' = 'idle';
  private untilRelease = false;
  private queuedPunches = 0;
  private direction = 0;
  private shotRemaining = 0;

  // Keep up to two follow-ups while the current punch finishes.
  nextPunch(tapped: boolean, direction: number, ready: boolean) {
    if (!direction || direction !== this.direction) this.queuedPunches = 0;
    this.direction = direction;
    if (direction && tapped) this.queuedPunches = Math.min(2, this.queuedPunches + 1);
    if (!ready || !this.queuedPunches) return false;
    this.queuedPunches--;
    return true;
  }

  wantsShot(shot: boolean, queued: boolean, delta: number, buffer: number) {
    this.shotRemaining = shot && queued ? buffer : Math.max(0, this.shotRemaining - delta);
    return shot || this.shotRemaining > 0;
  }

  fired() { this.shotRemaining = 0; }

  update(held: boolean, queued: boolean, close: boolean, delta: number) {
    if (this.untilRelease) {
      if (!held) this.untilRelease = false;
      return { melee: false, shot: false, charge: false };
    }
    if (this.mode === 'idle' && (held || queued)) {
      if (close) this.shotRemaining = 0;
      this.mode = close ? 'pending' : 'cannon';
      this.age = 0;
    }
    if (this.mode === 'pending') {
      if (!held) {
        this.mode = 'idle';
        return { melee: close, shot: !close, charge: false };
      }
      this.age += delta;
      if (this.age < MELEE_TAP_MS) return { melee: false, shot: false, charge: false };
      this.mode = 'cannon';
    }
    const cannon = this.mode === 'cannon';
    if (!held) this.mode = 'idle';
    return { melee: false, shot: cannon && (held || queued), charge: cannon && held };
  }

  cancel(held = false) {
    this.mode = 'idle';
    this.age = 0;
    this.untilRelease ||= held;
    this.queuedPunches = this.shotRemaining = 0;
  }
}

export class CampaignFinisher {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private mark: Phaser.GameObjects.Graphics | null = null;
  private age = 0;
  private direction = 1;
  private kind = '';
  private start = { x: 0, y: 0 };
  private release = { x: 0, y: 0 };
  private size = { w: 0, h: 0 };
  private reaction = "";
  private impact = false;
  private impactSide = 1;
  private reduced = false;
  private kickSound = false;
  private throwing = false;
  private poseCanceled = false;

  constructor(private scene: Phaser.Scene) {}

  get facing() { return this.direction; }
  get active() { return Boolean(this.sprite); }
  get planted() { return this.active && !this.poseCanceled && this.age < this.poseDuration; }
  get poseDuration() { return this.throwing ? 380 : FINISHER_POSE_MS; }
  private get releaseAt() { return this.throwing ? 260 : 132; }
  get frame() {
    if (this.throwing) return this.age < 85 ? 4 : this.age < 175 ? 5 : this.age < 260 ? 2 : 6;
    return this.age < 62 ? 0 : this.age < 132 ? 1 : 2;
  }

  begin(enemy: Phaser.Physics.Arcade.Sprite, player: Phaser.Physics.Arcade.Sprite, facing: number, reduced: boolean, hero: CharacterId) {
    this.clear();
    this.age = 0;
    this.throwing = hero === 'xgod';
    this.kind = String(enemy.getData('kind'));
    const key = enemy.getData('reactionKey');
    this.reaction = key && this.scene.textures.exists(key) ? key : '';
    this.direction = facing;
    const camera = this.scene.cameras.main;
    const heroScreenX = player.x - camera.scrollX;
    // Keep the foreground silhouette away from a hero at the edge of the screen.
    this.impactSide = heroScreenX < camera.width * .4 ? 1 : heroScreenX > camera.width * .6 ? -1 : facing;
    this.reduced = reduced;
    this.poseCanceled = false;
    this.impact = this.kickSound = false;
    this.start = { x: enemy.x, y: enemy.y };
    const body = player.body as Phaser.Physics.Arcade.Body;
    this.release = { x: player.x + facing * (hero === 'killer_klause' ? 107 : 76), y: body.bottom - (this.throwing ? 86 : 54) };
    this.size = { w: enemy.displayWidth, h: enemy.displayHeight };
    this.sprite = this.scene.add.sprite(enemy.x, enemy.y, enemy.texture.key, enemy.frame.name)
      .setOrigin(enemy.originX, enemy.originY).setDisplaySize(this.size.w, this.size.h)
      .setFlipX(enemy.flipX).setDepth(19);
    if (this.throwing) {
      const bounds = this.sprite.getBounds();
      this.start = { x: bounds.centerX, y: bounds.centerY };
      this.sprite.setOrigin(.5).setPosition(this.start.x, this.start.y);
    }
    if (this.reaction) {
      const target = enemy.body as Phaser.Physics.Arcade.Body;
      const size = Math.max(target.height * 1.18, target.width, 64);
      this.size = {w:size,h:size};
      this.start = {x:target.center.x, y:target.bottom - size * .47};
      this.sprite.setTexture(this.reaction, 0).setOrigin(.5).setPosition(this.start.x,this.start.y)
        .setFlipX(facing < 0).setDisplaySize(size,size);
    }
    this.mark = this.scene.add.graphics().setScrollFactor(0).setDepth(32);
    playSfx('punchSwing', { pitch: .72, volume: .55 });
  }

  cancelPose() { this.poseCanceled = true; }

  update(delta: number) {
    if (!this.sprite) return;
    this.age += delta;
    // Share flight and impact timing after the longer two-handed windup.
    const age = this.age - this.releaseAt + 132;
    if (age >= (this.reduced ? LATERAL_END : EFFECT_END)) { this.clear(); return; }
    const s = this.sprite;
    const camera = this.scene.cameras.main;
    if (this.throwing && this.age < this.releaseAt) {
      const pull = Phaser.Math.SmoothStep(this.age, 0, 130);
      const kick = Phaser.Math.SmoothStep(this.age, 165, 260);
      s.setPosition(Phaser.Math.Linear(this.start.x, this.release.x - this.direction * 26, pull) + this.direction * kick * 26,
        Phaser.Math.Linear(this.start.y, this.release.y + 10, pull) - kick * 10)
        .setAngle(this.direction * (kick * 26 - pull * 18));
      return;
    }
    if (age < 132) {
      const t = Phaser.Math.Clamp(this.age / 105, 0, 1);
      s.setPosition(Phaser.Math.Linear(this.start.x, this.release.x - this.direction * 35, t),
        Phaser.Math.Linear(this.start.y, this.release.y + 10, t)).setAngle(-18 * t * this.direction);
      return;
    }
    if (!this.kickSound) {
      this.kickSound = true;
      if (this.reaction) s.setFrame(1).setFlipX(false);
      playSfx('punchHit', { pitch: .65, volume: .75 });
    }
    if (this.reduced) {
      const t = (age - 132) / (LATERAL_END - 132);
      const x = this.release.x + this.direction * t * 170;
      const y = this.release.y - Math.sin(t * Math.PI) * 35;
      s.setPosition(x, y).setAlpha(1 - t).setAngle(20 * t * this.direction);
      this.drawImpact(this.release.x - camera.scrollX, this.release.y - camera.scrollY, Math.max(0, 1 - t * 3));
      return;
    }

    const fromX = this.release.x - camera.scrollX;
    const fromY = this.release.y - camera.scrollY;
    const toX = camera.width * (this.impactSide === 1 ? .69 : .31);
    const toY = camera.height * .39;
    const large = Math.min(camera.height * .48 / this.size.h, camera.width * .33 / this.size.w);
    const t = Phaser.Math.Clamp((age - 132) / (FLIGHT_END - 132), 0, 1);
    s.setScrollFactor(0).setDepth(31).setOrigin(.5);
    if (age < FLIGHT_END) {
      const growth = Phaser.Math.Linear(this.throwing ? 1 : Math.min(.85, large * .55), large, t * t);
      s.setPosition(Phaser.Math.Linear(fromX, toX, t), Phaser.Math.Linear(fromY, toY, t) - Math.sin(t * Math.PI) * 35)
        .setDisplaySize(this.size.w * growth, this.size.h * growth).setAngle(this.direction * (1 - t) * (this.throwing ? 8 : -18));
      return;
    }
    if (!this.impact) {
      this.impact = true;
      if (this.reaction) s.setFrame(2);
      playSfx('stomp', { pitch: .8, volume: .65 });
    }
    const elapsed = age - FLIGHT_END;
    const slide = Phaser.Math.Clamp((elapsed - STICK_MS) / SLIDE_MS, 0, 1);
    const squash = (1 - Phaser.Math.SmoothStep(elapsed, 0, 145)) * (HEAVY.has(this.kind) ? .27 : .2);
    const drop = (camera.height - toY + this.size.h * large * .55) * slide * slide;
    s.setPosition(toX + this.direction * slide * 13, toY + drop)
      .setAngle(this.direction * 9 * slide)
      .setDisplaySize(this.size.w * large * (1 + squash), this.size.h * large * (1 - squash))
      .setAlpha(1 - Phaser.Math.SmoothStep(slide, .68, 1));
    this.drawGlass(toX, toY, this.size.w * large, drop, elapsed, slide);
  }

  private drawGlass(x:number, y:number, size:number, drop:number, elapsed:number, slide:number) {
    const glass = this.mark;
    if (!glass) return;
    glass.clear();
    const fade = 1 - Phaser.Math.SmoothStep(slide, .52, 1);
    // Reflections stay on the pane while the face and palm streaks slip down.
    for (const side of [-1, 1]) {
      const hand = x + side * size * .36;
      glass.lineStyle(7, 0xe4fbff, .26 * fade).lineBetween(hand,y,hand,y + drop);
      glass.lineStyle(2, 0xffffff, .58 * fade).lineBetween(hand+6,y,hand+6,y+drop);
      for (const offset of [0, .045]) {
        const left = x + size * (side * .31 + offset);
        const top = y - size * (side * .25 + .06);
        glass.lineStyle(offset ? 3 : 7, 0xffffff, .68 * fade)
          .lineBetween(left,top,left + size * .12,top - size * .15);
      }
    }
    const flash = 1 - Phaser.Math.SmoothStep(elapsed, 30, 220);
    if (!flash) return;
    for (let i=0; i<13; i++) {
      const angle = i * Math.PI * 2 / 13;
      const dx = Math.cos(angle) * size, dy = Math.sin(angle) * size;
      const r = .48 + (1-flash)*.08;
      const end = r + (i%2 ? .10 : .18);
      glass.lineStyle(8, 0x281837, flash).lineBetween(x+dx*r,y+dy*r,x+dx*end,y+dy*end);
      glass.lineStyle(4, 0xffed83, flash).lineBetween(x+dx*r,y+dy*r,x+dx*end,y+dy*end);
    }
  }

  private drawImpact(x: number, y: number, alpha: number) {
    const mark = this.mark;
    if (!mark) return;
    mark.clear();
    if (!alpha) return;
    const points = Array.from({ length: 20 }, (_, i) => {
      const angle = i * Math.PI / 10;
      const radius = i % 2 ? 25 : 58 + (i % 3) * 10;
      return new Phaser.Geom.Point(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    });
    mark.fillStyle(0xffd474, alpha * .88).lineStyle(4, 0x302136, alpha).fillPoints(points, true).strokePoints(points, true);
    mark.lineStyle(3, 0xfff1c4, alpha);
    for (const angle of [-2.65, -1.7, -.68, .45, 2.6]) {
      mark.lineBetween(x + Math.cos(angle) * 86, y + Math.sin(angle) * 86,
        x + Math.cos(angle) * 106, y + Math.sin(angle) * 106);
    }
  }

  read() {
    return this.active ? {
      kind: this.kind, age: Math.round(this.age), phase: this.age < this.releaseAt ? 'grab' : this.age - this.releaseAt + 132 < FLIGHT_END ? 'launch' : 'impact',
      ending: this.reduced ? 'lateral' : 'slide',
      reaction: this.reaction, frame: this.sprite?.frame.name, y: this.sprite?.y,
      direction: this.direction, planted: this.planted,
    } : null;
  }

  clear() {
    this.sprite?.destroy();
    this.mark?.destroy();
    this.sprite = this.mark = null;
  }
}
