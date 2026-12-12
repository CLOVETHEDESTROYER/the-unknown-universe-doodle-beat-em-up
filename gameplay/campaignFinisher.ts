import Phaser from 'phaser';
import { playSfx } from '../audio/gameAudio';
import type { CharacterId } from '../types';

export const MELEE_TAP_MS = 160;
export const TAP_MELEE_REACH = 105;
export const KLAUSE_GRAB_REACH = 140;
export const FINISHER_POSE_MS = 220;
const FLIGHT_END = 410;
const EFFECT_END = 630;
const FOLDER = '/characters/campaign-finishers-v1/';
const HEAVY = new Set(['giant', 'boiler', 'bellkeeper', 'mimic']);
const ELIGIBLE = new Set(['walker', 'dasher', 'giant', 'spider', 'terror', 'bumper', 'tagger', 'bellkeeper', 'boiler', 'mantis', 'mimic']);

export function canLaunchEnemy(kind: string) {
  return ELIGIBLE.has(kind);
}

export function finisherArt(hero: CharacterId) {
  if (hero === 'xgod') return { key: 'campaign_finisher_xgod', file: FOLDER + 'xgod-grapple.webp', cell: 288, foot: 274, height: 210 };
  if (hero === 'killer_kai') return { key: 'campaign_finisher_kai', file: FOLDER + 'kai.webp', cell: 384, foot: 350, height: 222 };
  if (hero === 'killer_klause') return { key: 'campaign_finisher_klause', file: FOLDER + 'klause.webp', cell: 640, foot: 600, height: 405 };
}

export class CloseAttackInput {
  private age = 0;
  private mode: 'idle' | 'pending' | 'cannon' = 'idle';
  private untilRelease = false;

  update(held: boolean, queued: boolean, close: boolean, delta: number) {
    if (this.untilRelease) {
      if (!held) this.untilRelease = false;
      return { melee: false, shot: false, charge: false };
    }
    if (this.mode === 'idle' && (held || queued)) {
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
    this.mark = this.scene.add.graphics().setScrollFactor(0).setDepth(32);
    playSfx('punchSwing', { pitch: .72, volume: .55 });
  }

  cancelPose() { this.poseCanceled = true; }

  update(delta: number) {
    if (!this.sprite) return;
    this.age += delta;
    // Share flight and impact timing after the longer two-handed windup.
    const age = this.age - this.releaseAt + 132;
    if (age >= EFFECT_END) { this.clear(); return; }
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
      playSfx('punchHit', { pitch: .65, volume: .75 });
    }
    if (this.reduced) {
      const t = (age - 132) / (EFFECT_END - 132);
      const x = this.release.x + this.direction * t * 170;
      const y = this.release.y - Math.sin(t * Math.PI) * 35;
      s.setPosition(x, y).setAlpha(1 - t).setAngle(20 * t * this.direction);
      this.drawImpact(this.release.x - camera.scrollX, this.release.y - camera.scrollY, Math.max(0, 1 - t * 3));
      return;
    }

    const fromX = this.release.x - camera.scrollX;
    const fromY = this.release.y - camera.scrollY;
    const toX = camera.width * (this.impactSide === 1 ? .76 : .24);
    const toY = camera.height * .43;
    const large = Math.min(camera.height * .46 / this.size.h, camera.width * .31 / this.size.w, 2.8);
    const t = Phaser.Math.Clamp((age - 132) / (FLIGHT_END - 132), 0, 1);
    s.setScrollFactor(0).setDepth(31).setOrigin(.5);
    if (age < FLIGHT_END) {
      const growth = Phaser.Math.Linear(this.throwing ? 1 : Math.min(.85, large * .55), large, t * t);
      s.setPosition(Phaser.Math.Linear(fromX, toX, t), Phaser.Math.Linear(fromY, toY, t) - Math.sin(t * Math.PI) * 35)
        .setDisplaySize(this.size.w * growth, this.size.h * growth).setAngle(this.direction * (this.throwing ? 8 + t * (HEAVY.has(this.kind) ? 7 : 161) : t * 185 - 16));
      return;
    }
    if (!this.impact) {
      this.impact = true;
      playSfx('stomp', { pitch: .8, volume: .65 });
    }
    const exit = (age - FLIGHT_END) / (EFFECT_END - FLIGHT_END);
    const heavy = HEAVY.has(this.kind);
    s.setPosition(heavy ? toX + this.direction * 28 * exit : Phaser.Math.Linear(toX, this.impactSide === 1 ? camera.width + 125 : -125, exit),
      heavy ? Phaser.Math.Linear(toY, camera.height + 80, exit * exit) : toY - Math.sin(exit * Math.PI) * 65 + exit * 40)
      .setAngle(this.direction * (heavy ? 15 : 169 + exit * 160))
      .setDisplaySize(this.size.w * large * (1 - .25 * exit), this.size.h * large * (.86 + .14 * exit))
      .setAlpha(1 - exit * .8);
    this.drawImpact(toX, toY, Math.max(0, 1 - exit * 2.2));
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
      ending: this.reduced ? 'lateral' : HEAVY.has(this.kind) ? 'slide' : 'rebound',
      direction: this.direction, planted: this.planted,
    } : null;
  }

  clear() {
    this.sprite?.destroy();
    this.mark?.destroy();
    this.sprite = this.mark = null;
  }
}
