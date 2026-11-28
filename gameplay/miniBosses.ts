import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";
import type { DifficultyMode } from "../types";
import type { BattlefieldDropKind } from "./battlefieldLayouts";
import { shiftBridgeX } from "./bridgeChasms";
import { difficultyCombatTuning } from "./metalSlugCombat";

export interface MiniBossPlan {
  id: string;
  level: number;
  name: string;
  x: number;
  floor: number;
  minX: number;
  maxX: number;
  hp: number;
  primaryColor: number;
  accentColor: number;
  weaponDrop: BattlefieldDropKind;
  bonusDrop: BattlefieldDropKind;
}

export function miniBossForLevel(level: number): MiniBossPlan | null {
  const applyShift = (plan: MiniBossPlan): MiniBossPlan => ({
    ...plan,
    x: shiftBridgeX(level, plan.x),
    minX: shiftBridgeX(level, plan.minX),
    maxX: shiftBridgeX(level, plan.maxX)
  });
  if (level === 1) {
    return applyShift({
      id: "l1-iron-dozer",
      level: 1,
      name: "IRON DOZER MK-I",
      x: 6120,
      floor: 480,
      minX: 5860,
      maxX: 6240,
      hp: 24,
      primaryColor: 0x64748b,
      accentColor: 0xf59e0b,
      weaponDrop: "fan",
      bonusDrop: "grenades"
    });
  }
  if (level === 2) {
    return applyShift({
      id: "l2-phantom-hearse",
      level: 2,
      name: "PHANTOM HEARSE TANK",
      x: 5820,
      floor: 480,
      minX: 5520,
      maxX: 5960,
      hp: 28,
      primaryColor: 0x334155,
      accentColor: 0x34d399,
      weaponDrop: "homing",
      bonusDrop: "medkit"
    });
  }
  if (level === 3) {
    return applyShift({
      id: "l3-magma-drill",
      level: 3,
      name: "MAGMA DRILL RIG",
      x: 4060,
      floor: 520,
      minX: 3820,
      maxX: 4280,
      hp: 30,
      primaryColor: 0x7c2d12,
      accentColor: 0xfb923c,
      weaponDrop: "rapid",
      bonusDrop: "medkit"
    });
  }
  if (level === 4) {
    return applyShift({
      id: "l4-thorn-walker",
      level: 4,
      name: "THORN WALKER",
      x: 5400,
      floor: 520,
      minX: 5140,
      maxX: 5540,
      hp: 30,
      primaryColor: 0x365314,
      accentColor: 0xa3e635,
      weaponDrop: "homing",
      bonusDrop: "grenades"
    });
  }
  if (level === 6) {
    return applyShift({
      id: "l6-dread-interceptor",
      level: 6,
      name: "DREAD INTERCEPTOR",
      x: 4080,
      floor: 520,
      minX: 3820,
      maxX: 4300,
      hp: 34,
      primaryColor: 0x3b0764,
      accentColor: 0xc084fc,
      weaponDrop: "fan",
      bonusDrop: "medkit"
    });
  }
  return null;
}

export interface MiniBossHost {
  player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  projectiles: Phaser.Physics.Arcade.Group;
  difficulty: DifficultyMode;
  cameraMotion: () => boolean;
  onGrantScore: (points: number) => void;
  onSpawnDrop: (x: number, y: number, kind: BattlefieldDropKind) => void;
  onPopupCallout: (x: number, y: number, text: string, color: string) => void;
  onShowGoArrow: (now: number) => void;
  onTriggerHitStop: (ms: number) => void;
  onDamagePlayer: (damage: number) => void;
}

export interface MiniBossSnapshot {
  id: string;
  name: string;
  x: number;
  floor: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  engaged: boolean;
  defeated: boolean;
}

function ensureMiniBossTexture(scene: Phaser.Scene, plan: MiniBossPlan): string {
  const key = `ms_miniboss_l${plan.level}`;
  if (scene.textures.exists(key)) return key;
  const g = scene.add.graphics();
  const dark = 0x181326;
  const hull = plan.primaryColor;
  const accent = plan.accentColor;

  // Heavy armored tread base (176x132)
  g.fillStyle(dark).fillRoundedRect(10, 84, 156, 42, 16);
  g.fillStyle(0x27272a).fillRoundedRect(16, 90, 144, 30, 12);
  for (let wx = 32; wx <= 144; wx += 28) {
    g.fillStyle(0x52525b).fillCircle(wx, 105, 11);
    g.fillStyle(accent).fillCircle(wx, 105, 5);
    g.lineStyle(3, dark).strokeCircle(wx, 105, 11);
  }
  // Armored chassis & sloped front glacis
  g.fillStyle(dark).fillRoundedRect(18, 40, 140, 52, 12);
  g.fillStyle(hull).fillRoundedRect(23, 45, 130, 42, 9);
  // Hazard accent stripe
  g.fillStyle(accent).fillRect(26, 68, 124, 10);
  g.lineStyle(3, dark).lineBetween(24, 68, 150, 68).lineBetween(24, 78, 150, 78);
  // Rivets
  g.fillStyle(0xe2e8f0);
  for (let rx = 34; rx <= 142; rx += 22) g.fillCircle(rx, 52, 2.6);
  // Upper turret dome & twin cannon barrels (facing left toward approaching hero)
  g.fillStyle(dark).fillRoundedRect(46, 12, 86, 36, 12);
  g.fillStyle(hull).fillRoundedRect(51, 17, 76, 26, 9);
  // Glowing visor slit
  g.fillStyle(0xef4444).fillRoundedRect(58, 24, 24, 9, 4);
  g.fillStyle(0xfef08a).fillRect(62, 26, 10, 4);
  // Heavy cannon barrel extending left
  g.fillStyle(dark).fillRoundedRect(2, 22, 54, 18, 5);
  g.fillStyle(0x475569).fillRoundedRect(6, 26, 46, 10, 3);
  g.fillStyle(accent).fillRect(4, 24, 8, 14);
  // Exhaust pipe on rear
  g.fillStyle(dark).fillRoundedRect(136, 16, 18, 30, 5);
  g.fillStyle(0x334155).fillRoundedRect(140, 20, 10, 22, 3);

  g.generateTexture(key, 176, 132);
  g.destroy();

  if (!scene.textures.exists("ms_miniboss_shell")) {
    const sg = scene.add.graphics();
    sg.fillStyle(0x181326).fillCircle(14, 14, 12);
    sg.fillStyle(0xf97316).fillCircle(14, 14, 9);
    sg.fillStyle(0xfef08a).fillCircle(12, 12, 4.5);
    sg.generateTexture("ms_miniboss_shell", 28, 28);
    sg.destroy();
  }
  return key;
}

/**
 * Mid-level Metal Slug Armored War-Machine Mini-Boss.
 * Engages when the player enters its courtyard, shifts to Overdrive at 50% HP,
 * and detonates in a multi-stage chain explosion with dual loot + GO!! arrow.
 */
export class MiniBossRuntime {
  readonly plan: MiniBossPlan | null;
  private sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody | null = null;
  private hpBar: Phaser.GameObjects.Graphics | null = null;
  private nameLabel: Phaser.GameObjects.Text | null = null;
  private tellGfx: Phaser.GameObjects.Graphics | null = null;
  private hp = 0;
  private maxHp = 0;
  private phase: 1 | 2 = 1;
  private engaged = false;
  private defeated = false;
  private moveDir = -1;
  private state: "patrol" | "tell" | "fire" = "patrol";
  private stateUntil = 0;
  private nextAttackAt = 0;
  private nextSmokeAt = 0;
  private flashUntil = 0;
  private attackIndex = 0;
  private spriteW = 216;
  private spriteH = 166;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private scene: Phaser.Scene,
    level: number,
    private host: MiniBossHost
  ) {
    this.plan = miniBossForLevel(level);
    if (!this.plan) return;

    const tuning = difficultyCombatTuning(host.difficulty);
    this.maxHp = Math.round(this.plan.hp * tuning.hpScale);
    this.hp = this.maxHp;

    const tex = ensureMiniBossTexture(scene, this.plan);
    const frame = scene.textures.get(tex).getSourceImage() as { width?: number; height?: number } | undefined;
    const natW = frame?.width || 280;
    const natH = frame?.height || 220;
    const targetW = level === 4 ? 210 : 224;
    this.spriteW = targetW;
    this.spriteH = Math.round((natH / natW) * targetW);

    this.sprite = scene.physics.add
      .sprite(this.plan.x, this.plan.floor + 2, tex)
      .setOrigin(0.5, 1)
      .setDisplaySize(this.spriteW, this.spriteH)
      .setDepth(12.5);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false).setImmovable(true).setSize(natW * 0.78, natH * 0.78, true);
    this.sprite.setData("miniBossId", this.plan.id);

    this.hpBar = scene.add.graphics().setDepth(20);
    this.tellGfx = scene.add.graphics().setDepth(21);
    this.nameLabel = scene.add
      .text(this.plan.x, this.plan.floor - this.spriteH - 26, this.plan.name, {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "19px",
        color: "#fde047",
        stroke: "#181326",
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);

    // Projectile hits on the war-machine
    scene.physics.add.overlap(host.projectiles, this.sprite, (projObj) => {
      const proj = projObj as Phaser.Physics.Arcade.Sprite;
      if (!proj.active || proj.getData("enemyProjectile") || this.defeated) return;
      const dmg = Number(proj.getData("damage")) || 2;
      const charged = Boolean(proj.getData("chargedShot"));
      if (this.damage(dmg)) {
        if (!charged) proj.destroy();
      }
    });

    // Contact ram damage on player
    scene.physics.add.overlap(host.player, this.sprite, () => {
      if (this.defeated || !this.engaged) return;
      this.host.onDamagePlayer(12);
    });
  }

  get activeSprite() {
    return this.sprite;
  }

  hasInRect(rect: Phaser.Geom.Rectangle): boolean {
    if (!this.sprite || !this.sprite.active || this.defeated) return false;
    const b = this.sprite.body as Phaser.Physics.Arcade.Body;
    return Phaser.Geom.Rectangle.Overlaps(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height));
  }

  damageInRadius(cx: number, cy: number, radius: number, dmg: number) {
    if (!this.sprite || !this.sprite.active || this.defeated) return;
    const b = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (Phaser.Math.Distance.Between(cx, cy, b.center.x, b.center.y) <= radius + 72) {
      this.damage(dmg);
    }
  }

  damage(amount: number): boolean {
    if (!this.plan || !this.sprite || !this.sprite.active || this.defeated) return false;
    this.engaged = true;
    this.hp = Math.max(0, this.hp - amount);
    const now = this.scene.time.now;
    this.flashUntil = now + 95;
    playSfx("swordHit", { volume: 0.62, pitch: 0.88 });
    this.spawnHitSpark(this.sprite.x + Phaser.Math.Between(-45, 45), this.sprite.y - Phaser.Math.Between(35, 95));

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      playSfx("explosion", { volume: 0.72, pitch: 0.92 });
      this.host.onPopupCallout(this.sprite.x, this.sprite.y - 148, "OVERDRIVE!", "#fb923c");
      if (this.host.cameraMotion() && !this.reducedMotion.matches) {
        this.scene.cameras.main.shake(150, 0.006);
      }
    }

    if (this.hp <= 0) {
      this.destroyWarMachine(now);
    }
    return true;
  }

  private destroyWarMachine(now: number) {
    if (!this.plan || !this.sprite || this.defeated) return;
    this.defeated = true;
    const cx = this.sprite.x;
    const cy = this.sprite.y - 60;
    const floor = this.plan.floor;
    this.tellGfx?.clear();
    this.hpBar?.clear();
    this.nameLabel?.setVisible(false);
    (this.sprite.body as Phaser.Physics.Arcade.Body).enable = false;

    this.host.onTriggerHitStop(75);
    playSfx("bossDeath", { volume: 0.78, pitch: 1.05 });
    playSfx("explosion", { volume: 0.88, pitch: 0.72 });
    if (this.host.cameraMotion() && !this.reducedMotion.matches) {
      this.scene.cameras.main.shake(320, 0.011);
    }

    // Classic Metal Slug 4-stage staggered detonation chain
    const offsets = [
      { dx: -44, dy: -20, delay: 0 },
      { dx: 38, dy: -36, delay: 120 },
      { dx: -16, dy: 12, delay: 240 },
      { dx: 0, dy: -16, delay: 360 }
    ];
    for (const blast of offsets) {
      this.scene.time.delayedCall(blast.delay, () => {
        if (!this.scene.sys.isActive()) return;
        if (blast.delay > 0) playSfx("explosion", { volume: 0.65, pitch: 0.8 + blast.delay / 1000 });
        const ring = this.scene.add
          .circle(cx + blast.dx, cy + blast.dy, 26, 0xff9f1c, 0.86)
          .setStrokeStyle(5, 0xfff8dc, 0.95)
          .setDepth(27);
        this.scene.tweens.add({
          targets: ring,
          scale: 3.1,
          alpha: 0,
          duration: 280,
          ease: "quad.out",
          onComplete: () => ring.destroy()
        });
      });
    }

    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      scaleY: 0.45,
      y: floor + 8,
      duration: 460,
      ease: "quad.in",
      onComplete: () => this.sprite?.setVisible(false)
    });

    this.host.onGrantScore(800);
    this.host.onPopupCallout(cx, floor - 146, `${this.plan.name} DESTROYED! +800`, "#fde047");
    this.host.onSpawnDrop(cx - 42, floor - 34, this.plan.weaponDrop);
    this.host.onSpawnDrop(cx + 42, floor - 34, this.plan.bonusDrop);
    this.host.onShowGoArrow(now);
  }

  private spawnHitSpark(x: number, y: number) {
    if (this.reducedMotion.matches) return;
    const puff = this.scene.add.circle(x, y, 11, 0xfef08a, 0.9).setDepth(26);
    this.scene.tweens.add({
      targets: puff,
      scale: 2.1,
      alpha: 0,
      duration: 140,
      onComplete: () => puff.destroy()
    });
  }

  private fireVolley(now: number) {
    if (!this.plan || !this.sprite) return;
    const tuning = difficultyCombatTuning(this.host.difficulty);
    const dir = this.host.player.x < this.sprite.x ? -1 : 1;
    const muzzleX = this.sprite.x + dir * (this.spriteW * 0.44);
    const muzzleY = this.sprite.y - this.spriteH * 0.66;
    this.attackIndex += 1;

    if (this.attackIndex % 2 === 1) {
      // Straight heavy cannon burst (2 shots in Phase 2)
      const count = this.phase === 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const speed = (340 + i * 75) * tuning.projectileSpeedScale;
        const shot = this.host.projectiles.create(
          muzzleX,
          muzzleY + i * 18,
          "ms_miniboss_shell"
        ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        shot
          .setDisplaySize(44, 26)
          .setFlipX(dir < 0)
          .setDepth(18)
          .setData("enemyProjectile", true)
          .setData("damage", 11)
          .setData("bossShotExpiresAt", now + 2600);
        shot.body.setAllowGravity(false).setSize(shot.width * 0.65, shot.height * 0.65, true);
        shot.setVelocity(dir * speed, 0);
      }
      playSfx("explosion", { volume: 0.45, pitch: 1.25 });
    } else {
      // Arcing mortar lob toward player position
      const shots = this.phase === 2 ? 2 : 1;
      for (let i = 0; i < shots; i++) {
        const dx = Phaser.Math.Clamp(this.host.player.x - muzzleX + (i === 1 ? dir * 110 : 0), -520, 520);
        const shot = this.host.projectiles.create(
          muzzleX,
          muzzleY - 12,
          "ms_miniboss_shell"
        ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        shot
          .setDisplaySize(46, 28)
          .setFlipX(dx < 0)
          .setDepth(18)
          .setData("enemyProjectile", true)
          .setData("damage", 12)
          .setData("bossShotExpiresAt", now + 2600);
        shot.body.setAllowGravity(true).setGravityY(-320).setSize(shot.width * 0.65, shot.height * 0.65, true);
        shot.setVelocity(dx * 0.95, -340 - i * 40);
      }
      playSfx("shipMissile", { volume: 0.48, pitch: 0.9 });
    }
  }

  update(delta: number, now: number) {
    if (!this.plan || !this.sprite || !this.sprite.active || this.defeated) return;
    const dist = Math.abs(this.host.player.x - this.sprite.x);
    if (!this.engaged && dist < 580) {
      this.engaged = true;
      this.nextAttackAt = now + 950;
      this.host.onPopupCallout(this.sprite.x, this.sprite.y - 154, `${this.plan.name}!`, "#fde047");
      playSfx("bossWarning", { volume: 0.5 });
    }

    // Visual tint & Phase 2 damage smoke
    if (now < this.flashUntil) this.sprite.setTint(0xfffbeb);
    else if (this.phase === 2) this.sprite.setTint(0xfca5a5);
    else this.sprite.clearTint();

    if (this.phase === 2 && !this.reducedMotion.matches && now >= this.nextSmokeAt) {
      this.nextSmokeAt = now + 150;
      const smoke = this.scene.add
        .circle(this.sprite.x + Phaser.Math.Between(-30, 30), this.sprite.y - 108, Phaser.Math.Between(7, 13), 0x334155, 0.72)
        .setDepth(14);
      this.scene.tweens.add({
        targets: smoke,
        y: smoke.y - 44,
        scale: 1.9,
        alpha: 0,
        duration: 480,
        onComplete: () => smoke.destroy()
      });
    }

    this.tellGfx?.clear();
    if (!this.engaged) return;

    // Face player
    const faceRight = this.host.player.x > this.sprite.x + 12;
    this.sprite.setFlipX(faceRight);

    const dt = delta / 1000;
    const speed = this.phase === 2 ? 96 : 62;
    if (this.state === "patrol") {
      this.sprite.x += this.moveDir * speed * dt;
      if (this.sprite.x <= this.plan.minX) this.moveDir = 1;
      else if (this.sprite.x >= this.plan.maxX) this.moveDir = -1;

      if (now >= this.nextAttackAt && dist < 640) {
        this.state = "tell";
        this.stateUntil = now + (this.phase === 2 ? 480 : 640);
        playSfx("ventWarning", { volume: 0.35, pitch: 1.15 });
      }
    } else if (this.state === "tell") {
      // Clear pulsing cannon telegraph before firing
      const dir = faceRight ? 1 : -1;
      const mx = this.sprite.x + dir * (this.spriteW * 0.44);
      const my = this.sprite.y - this.spriteH * 0.66;
      const pulse = 10 + Math.sin(now * 0.03) * 5;
      this.tellGfx
        ?.fillStyle(0xfef08a, 0.75)
        .fillCircle(mx, my, pulse)
        .lineStyle(3, 0xef4444, 0.95)
        .strokeCircle(mx, my, pulse + 6);
      if (now >= this.stateUntil) {
        this.fireVolley(now);
        this.state = "patrol";
        this.nextAttackAt = now + (this.phase === 2 ? 1250 : 1750);
      }
    }

    // Update HP bar & label above hull
    const barTop = this.sprite.y - this.spriteH - 12;
    this.nameLabel?.setPosition(this.sprite.x, barTop - 16).setVisible(true);
    const barW = 148;
    const ratio = Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1);
    this.hpBar?.clear();
    this.hpBar
      ?.fillStyle(0x181326, 0.92)
      .fillRoundedRect(this.sprite.x - barW / 2 - 2, barTop, barW + 4, 12, 5)
      .fillStyle(this.phase === 2 ? 0xef4444 : 0xf59e0b)
      .fillRoundedRect(this.sprite.x - barW / 2, barTop + 2, barW * ratio, 8, 3);
  }

  read(): MiniBossSnapshot | null {
    if (!this.plan) return null;
    return {
      id: this.plan.id,
      name: this.plan.name,
      x: Math.round(this.sprite?.x ?? this.plan.x),
      floor: this.plan.floor,
      hp: this.hp,
      maxHp: this.maxHp,
      phase: this.phase,
      engaged: this.engaged,
      defeated: this.defeated
    };
  }

  destroy() {
    this.sprite?.destroy();
    this.hpBar?.destroy();
    this.nameLabel?.destroy();
    this.tellGfx?.destroy();
  }
}
