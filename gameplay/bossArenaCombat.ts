import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";
import type { BattlefieldDropKind } from "./battlefieldLayouts";
import { foregroundArt } from './foregroundArt';

export interface BossArenaHost {
  player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  enemies: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  getPlayerHealthRatio: () => number;
  cameraMotion: () => boolean;
  onDamageBoss: (enemy: Phaser.Physics.Arcade.Sprite, damage: number) => boolean;
  onSpawnDrop: (x: number, y: number, kind: BattlefieldDropKind) => void;
  onPopupCallout: (x: number, y: number, text: string, color: string) => void;
  onTriggerHitStop: (ms: number) => void;
}

interface ArenaBarrel {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  hp: number;
  exploded: boolean;
}

interface ParachuteCrate {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  chute: Phaser.GameObjects.Graphics;
  floorY: number;
  drop: BattlefieldDropKind;
  opened: boolean;
  landed: boolean;
  swayPhase: number;
}

export interface BossArenaSnapshot {
  active: boolean;
  barrelsActive: number;
  cratesActive: number;
  airDropsSpawned: number;
  barrelsDetonated: number;
}

/**
 * Metal Slug Boss Arena combat enhancer:
 * - Hand-drawn stacked iron portcullis wall on arena lock
 * - Tactical explosive barrels inside boss yards (with mid-fight respawns)
 * - Parachuting mid-fight supply crates (medkit / grenades / heavy weapon)
 * - Cinematic 7-stage boss defeat explosion chain
 */
export class BossArenaRuntime {
  private active = false;
  private arenaLeft = 0;
  private arenaRight = 0;
  private arenaFloor = 480;
  private lockGateSprites: Phaser.GameObjects.Image[] = [];
  private barrels: ArenaBarrel[] = [];
  private crates: ParachuteCrate[] = [];
  private barrelGroup: Phaser.Physics.Arcade.Group;
  private crateGroup: Phaser.Physics.Arcade.Group;
  private nextSupplyAt = 0;
  private nextBarrelRefillAt = 0;
  private airDropsSpawned = 0;
  private barrelsDetonated = 0;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private scene: Phaser.Scene,
    private host: BossArenaHost
  ) {
    this.barrelGroup = scene.physics.add.group({ allowGravity: false, immovable: true });
    this.crateGroup = scene.physics.add.group({ allowGravity: false, immovable: true });

    scene.physics.add.overlap(host.projectiles, this.barrelGroup, (projObj, barrelObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Sprite;
      if (!proj.active || proj.getData("enemyProjectile")) return;
      const entry = this.barrels.find((b) => b.sprite === barrelObj && !b.exploded);
      if (!entry) return;
      if (!proj.getData("chargedShot")) proj.destroy();
      this.damageBarrel(entry, Number(proj.getData("damage")) || 2);
    });

    scene.physics.add.overlap(host.projectiles, this.crateGroup, (projObj, crateObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Sprite;
      if (!proj.active || proj.getData("enemyProjectile")) return;
      const entry = this.crates.find((c) => c.sprite === crateObj && !c.opened);
      if (!entry) return;
      if (!proj.getData("chargedShot")) proj.destroy();
      this.openCrate(entry);
    });

    scene.physics.add.overlap(host.player, this.crateGroup, (_, crateObj) => {
      const entry = this.crates.find((c) => c.sprite === crateObj && !c.opened);
      if (!entry) return;
      this.openCrate(entry);
    });
  }

  enter(left: number, right: number, floorY: number, now: number) {
    if (this.active) return;
    this.active = true;
    this.arenaLeft = left;
    this.arenaRight = right;
    this.arenaFloor = floorY;
    this.nextSupplyAt = now + 9500;
    this.nextBarrelRefillAt = now + 13000;

    this.spawnLockGate(left + 12, floorY);
    // Drop 2 tactical explosive barrels on opposite wings of the boss yard
    const span = Math.max(360, right - left);
    this.spawnBarrel(left + span * 0.24, floorY);
    this.spawnBarrel(left + span * 0.74, floorY);
  }

  exit() {
    if (!this.active && this.lockGateSprites.length === 0) return;
    this.active = false;
    for (const gate of this.lockGateSprites) {
      if (!gate.active) continue;
      this.scene.tweens.add({
        targets: gate,
        y: gate.y - 160,
        alpha: 0,
        duration: 280,
        ease: "quad.in",
        onComplete: () => gate.destroy()
      });
    }
    this.lockGateSprites = [];
    this.clearProps();
  }

  onBossPhaseShift(bossX: number, bossY: number, phase: number) {
    if (!this.active) return;
    this.host.onTriggerHitStop(55);
    playSfx("regentPhase", { volume: 0.65 });
    const ring = this.scene.add
      .circle(bossX, bossY - 60, 32, 0xf59e0b, 0.42)
      .setStrokeStyle(5, 0xfef08a, 0.95)
      .setDepth(26);
    this.scene.tweens.add({
      targets: ring,
      scale: 4.0,
      alpha: 0,
      duration: 340,
      ease: "quad.out",
      onComplete: () => ring.destroy()
    });
    this.host.onPopupCallout(bossX, bossY - 148, `PHASE ${phase}!`, "#fb923c");
    // Drop an emergency supply crate on phase transition so intense fights stay thrilling
    this.spawnAirDrop(this.scene.time.now);
  }

  triggerBossDefeatFireworks(bossX: number, floorY: number) {
    this.host.onTriggerHitStop(85);
    const bursts = [
      { dx: -48, dy: -90, delay: 0, scale: 3.1, color: 0xff9f1c },
      { dx: 52, dy: -115, delay: 160, scale: 2.9, color: 0xfef08a },
      { dx: -26, dy: -45, delay: 320, scale: 3.3, color: 0xf97316 },
      { dx: 36, dy: -75, delay: 490, scale: 3.0, color: 0xff9f1c },
      { dx: -56, dy: -120, delay: 680, scale: 3.2, color: 0xfef08a },
      { dx: 12, dy: -65, delay: 880, scale: 3.6, color: 0xf97316 },
      { dx: 0, dy: -95, delay: 1120, scale: 4.5, color: 0xfffbeb }
    ];
    for (const b of bursts) {
      this.scene.time.delayedCall(b.delay, () => {
        if (!this.scene.sys.isActive()) return;
        playSfx("explosion", { volume: b.delay === 1120 ? 0.9 : 0.65, pitch: 0.72 + b.delay / 3500 });
        if (this.host.cameraMotion() && !this.reducedMotion.matches) {
          this.scene.cameras.main.shake(b.delay === 1120 ? 280 : 120, b.delay === 1120 ? 0.011 : 0.0055);
        }
        const ring = this.scene.add
          .circle(bossX + b.dx, floorY + b.dy, 28, b.color, 0.84)
          .setStrokeStyle(5, 0xfffbeb, 0.95)
          .setDepth(28);
        this.scene.tweens.add({
          targets: ring,
          scale: b.scale,
          alpha: 0,
          duration: 320,
          ease: "quad.out",
          onComplete: () => ring.destroy()
        });
      });
    }
  }

  damageInRadius(cx: number, cy: number, radius: number, damage: number) {
    for (const b of [...this.barrels]) {
      if (b.exploded || !b.sprite.active) continue;
      if (Phaser.Math.Distance.Between(cx, cy, b.sprite.x, b.sprite.y - 36) <= radius + 36) {
        this.damageBarrel(b, damage);
      }
    }
  }

  private spawnLockGate(x: number, floorY: number) {
    if (!this.scene.textures.exists("ms_lock_gate")) return;
    for (let i = 0; i < 3; i++) {
      const targetY = floorY - i * 136;
      const gate = this.scene.add
        .image(x, targetY - 140, "ms_lock_gate")
        .setOrigin(0.5, 1)
        .setDisplaySize(54, 142)
        .setDepth(15);
      this.scene.tweens.add({
        targets: gate,
        y: targetY,
        duration: 240,
        delay: i * 45,
        ease: "bounce.out"
      });
      this.lockGateSprites.push(gate);
    }
    playSfx("stomp", { volume: 0.6, pitch: 0.65 });
  }

  private spawnBarrel(x: number, floorY: number) {
    const art = foregroundArt(this.scene, 'barrel', 'ms_barrel');
    if (!this.scene.textures.exists(art[0])) return;
    const sprite = this.barrelGroup.create(x, floorY - 160, ...art) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    sprite.setOrigin(0.5, 1).setDisplaySize(66, 82).setDepth(11.5).setAlpha(0.95);
    (sprite.body as Phaser.Physics.Arcade.Body).setSize(sprite.width * 0.78, sprite.height * 0.85, true);
    this.scene.tweens.add({
      targets: sprite,
      y: floorY,
      duration: 340,
      ease: "bounce.out",
      onComplete: () => {
        if (sprite.active) playSfx("landing", { volume: 0.35, pitch: 0.85 });
      }
    });
    this.barrels.push({ sprite, hp: 2, exploded: false });
  }

  private damageBarrel(entry: ArenaBarrel, dmg: number) {
    if (entry.exploded || !entry.sprite.active) return;
    entry.hp -= dmg;
    entry.sprite.setTint(0xfffbeb);
    this.scene.time.delayedCall(75, () => {
      if (entry.sprite.active) entry.sprite.clearTint();
    });
    if (entry.hp <= 0) {
      entry.exploded = true;
      this.barrelsDetonated += 1;
      const x = entry.sprite.x;
      const y = entry.sprite.y - 36;
      entry.sprite.destroy();
      this.barrels = this.barrels.filter((b) => b !== entry);

      playSfx("explosion", { volume: 0.85, pitch: 0.84 });
      this.host.onTriggerHitStop(45);
      if (this.host.cameraMotion() && !this.reducedMotion.matches) {
        this.scene.cameras.main.shake(170, 0.008);
      }

      const blast = this.scene.add
        .circle(x, y, 32, 0xff6b2b, 0.82)
        .setStrokeStyle(5, 0xfff8dc, 0.95)
        .setDepth(27);
      this.scene.tweens.add({
        targets: blast,
        scale: 4.0,
        alpha: 0,
        duration: 280,
        ease: "quad.out",
        onComplete: () => blast.destroy()
      });

      // Blast nearby boss/enemies
      for (const child of [...this.host.enemies.getChildren()]) {
        const foe = child as Phaser.Physics.Arcade.Sprite;
        if (!foe.active || Number(foe.getData("hp")) <= 0) continue;
        const body = foe.body as Phaser.Physics.Arcade.Body;
        if (Phaser.Math.Distance.Between(x, y, body.center.x, body.center.y) <= 210) {
          this.host.onDamageBoss(foe, 7);
        }
      }
    }
  }

  spawnAirDrop(now: number) {
    if (!this.active || this.crates.length >= 2) return;
    const span = Math.max(320, this.arenaRight - this.arenaLeft);
    const x = this.arenaLeft + span * (0.28 + Math.random() * 0.44);
    const lowHp = this.host.getPlayerHealthRatio() < 0.62;
    const pool: BattlefieldDropKind[] = lowHp ? ["medkit", "medkit", "grenades"] : ["grenades", "rapid", "fan", "homing"];
    const drop = pool[this.airDropsSpawned % pool.length];
    this.airDropsSpawned += 1;

    const sprite = this.crateGroup.create(x, 60, ...foregroundArt(this.scene, 'crate', 'ms_ammo_crate')) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    sprite.setOrigin(0.5, 1).setDisplaySize(68, 62).setDepth(13);
    (sprite.body as Phaser.Physics.Arcade.Body).setSize(sprite.width * 0.85, sprite.height * 0.85, true);
    const chute = this.scene.add.graphics().setDepth(12.8);

    this.crates.push({
      sprite,
      chute,
      floorY: this.arenaFloor,
      drop,
      opened: false,
      landed: false,
      swayPhase: now * 0.004
    });
    this.host.onPopupCallout(x, 120, lowHp ? "MEDKIT DROP!" : "SUPPLY DROP!", "#a7f3d0");
    playSfx("spring", { volume: 0.4, pitch: 1.25 });
  }

  private openCrate(entry: ParachuteCrate) {
    if (entry.opened || !entry.sprite.active) return;
    entry.opened = true;
    const x = entry.sprite.x;
    const y = Math.min(entry.floorY - 24, entry.sprite.y - 22);
    entry.sprite.destroy();
    entry.chute.destroy();
    this.crates = this.crates.filter((c) => c !== entry);
    playSfx("powerup", { volume: 0.55, pitch: 1.05 });
    this.host.onSpawnDrop(x, y, entry.drop);
  }

  update(delta: number, now: number) {
    if (!this.active) return;
    const dt = delta / 1000;

    // Parachute descent animation
    for (const c of this.crates) {
      if (c.opened || !c.sprite.active) continue;
      if (!c.landed) {
        c.sprite.y = Math.min(c.floorY, c.sprite.y + 88 * dt);
        if (!this.reducedMotion.matches) {
          c.sprite.x += Math.sin(now * 0.004 + c.swayPhase) * 24 * dt;
        }
        c.chute.clear();
        const cx = c.sprite.x;
        const topY = c.sprite.y - 62;
        c.chute
          .lineStyle(2, 0x181326, 0.9)
          .lineBetween(cx - 24, topY - 24, cx - 18, topY + 6)
          .lineBetween(cx + 24, topY - 24, cx + 18, topY + 6)
          .fillStyle(0xfef3c7, 0.95)
          .fillEllipse(cx, topY - 26, 58, 28)
          .lineStyle(3, 0x181326, 0.95)
          .strokeEllipse(cx, topY - 26, 58, 28);
        if (c.sprite.y >= c.floorY) {
          c.landed = true;
          c.chute.clear();
          playSfx("landing", { volume: 0.35, pitch: 1.1 });
        }
      }
    }

    // Periodic mid-fight supply parachute drop
    if (now >= this.nextSupplyAt) {
      this.nextSupplyAt = now + 11500;
      this.spawnAirDrop(now);
    }

    // Replenish boss yard explosive barrels if both were detonated
    if (this.barrels.length === 0 && now >= this.nextBarrelRefillAt) {
      this.nextBarrelRefillAt = now + 14000;
      const span = Math.max(360, this.arenaRight - this.arenaLeft);
      this.spawnBarrel(this.arenaLeft + span * (Math.random() < 0.5 ? 0.25 : 0.72), this.arenaFloor);
    }
  }

  private clearProps() {
    for (const b of this.barrels) if (b.sprite.active) b.sprite.destroy();
    for (const c of this.crates) {
      if (c.sprite.active) c.sprite.destroy();
      c.chute.destroy();
    }
    this.barrels = [];
    this.crates = [];
  }

  read(): BossArenaSnapshot {
    return {
      active: this.active,
      barrelsActive: this.barrels.length,
      cratesActive: this.crates.length,
      airDropsSpawned: this.airDropsSpawned,
      barrelsDetonated: this.barrelsDetonated
    };
  }

  destroy() {
    this.active = false;
    for (const g of this.lockGateSprites) if (g.active) g.destroy();
    this.lockGateSprites = [];
    this.clearProps();
    this.barrelGroup.clear(true, true);
    this.crateGroup.clear(true, true);
  }
}
