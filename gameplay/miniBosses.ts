import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";
import type { DifficultyMode } from "../types";
import type { BattlefieldDropKind } from "./battlefieldLayouts";
import { authoredGroundX } from "./campaignRouteCoordinates";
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

export type MiniBossDamageSource = "small" | "ap" | "mortar" | "blast" | "kamikaze";

export function miniBossForLevel(level: number): MiniBossPlan | null {
  const applyShift = (plan: MiniBossPlan): MiniBossPlan => ({
    ...plan,
    x: authoredGroundX(level, plan.x),
    minX: authoredGroundX(level, plan.minX),
    maxX: authoredGroundX(level, plan.maxX)
  });
  if (level === 1) {
    return applyShift({
      id: "l1-iron-dozer",
      level: 1,
      name: "IRON DOZER MK-I",
      x: 6120,
      floor: 480,
      minX: 5820,
      maxX: 6260,
      hp: 185,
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
      minX: 5500,
      maxX: 5980,
      hp: 215,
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
      x: 4180,
      floor: 520,
      minX: 3920,
      maxX: 4580,
      hp: 245,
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
      x: 5420,
      floor: 520,
      minX: 5140,
      maxX: 5580,
      hp: 275,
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
      x: 4240,
      floor: 520,
      minX: 3960,
      maxX: 4640,
      hp: 315,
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
  armored: boolean;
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
  private state: "patrol" | "tell" | "charge" = "patrol";
  private pendingAttack: "salvo" | "mortar" | "charge" = "salvo";
  private chargeDir = -1;
  private stateUntil = 0;
  private nextAttackAt = 0;
  private nextSmokeAt = 0;
  private flashUntil = 0;
  private phaseArmorUntil = 0;
  private strobeUntil = 0;
  private strobeStartedAt = 0;
  private lastArmorHintAt = -9999;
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

    // Projectile hits on the war-machine (Sprite first, Group second so Phaser passes (boss, proj))
    scene.physics.add.overlap(this.sprite, host.projectiles, (bossObj, projObj) => {
      const proj = (projObj === this.sprite ? bossObj : projObj) as Phaser.Physics.Arcade.Sprite;
      if (!proj || proj === this.sprite || !proj.active || proj.getData("enemyProjectile") || this.defeated) return;
      const dmg = Number(proj.getData("damage")) || 2;
      const charged = Boolean(proj.getData("chargedShot"));
      const mechVulcan = Boolean(proj.getData("mechVulcan"));
      const source: MiniBossDamageSource = charged || mechVulcan ? "ap" : "small";
      if (this.damage(dmg, source)) {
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

  triggerStrobe(now: number) {
    this.strobeStartedAt = now;
    this.strobeUntil = now + 620;
    if (this.sprite?.active) {
      const baseX = this.spriteW;
      const baseY = this.spriteH;
      this.sprite.setDisplaySize(baseX * 1.12, baseY * 0.82);
      this.scene.tweens.add({
        targets: this.sprite,
        displayWidth: baseX,
        displayHeight: baseY,
        duration: 210,
        ease: "Back.out"
      });
    }
  }

  hasInRect(rect: Phaser.Geom.Rectangle): boolean {
    if (!this.sprite || !this.sprite.active || this.defeated) return false;
    const b = this.sprite.body as Phaser.Physics.Arcade.Body;
    return Phaser.Geom.Rectangle.Overlaps(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height));
  }

  damageInRadius(cx: number, cy: number, radius: number, dmg: number, source: MiniBossDamageSource = "blast") {
    if (!this.sprite || !this.sprite.active || this.defeated) return;
    const b = this.sprite.body as Phaser.Physics.Arcade.Body;
    if (Phaser.Math.Distance.Between(cx, cy, b.center.x, b.center.y) <= radius + 72) {
      this.damage(dmg, source);
    }
  }

  damage(amount: number, source: MiniBossDamageSource = "small"): boolean {
    if (!this.plan || !this.sprite || !this.sprite.active || this.defeated) return false;
    this.engaged = true;
    const now = this.scene.time.now;
    const armorIntact = this.phase === 1;
    let effective = amount;

    if (now < this.phaseArmorUntil) {
      effective = Math.max(0.5, amount * 0.25);
    } else if (armorIntact) {
      if (source === "small") {
        effective = Math.max(0.5, amount * 0.35);
      } else if (source === "ap") {
        effective = amount * 0.85;
      } else if (source === "mortar") {
        effective = amount * 1.2;
      } else if (source === "kamikaze") {
        effective = amount * 1.5;
      } else if (source === "blast") {
        effective = amount * 1.1;
      }
    } else if (source === "small") {
      effective = Math.max(0.6, amount * 0.85);
    } else if (source === "kamikaze") {
      effective = amount * 1.35;
    } else if (source === "mortar") {
      effective = amount * 1.15;
    }

    this.hp = Math.max(0, this.hp - effective);
    this.flashUntil = now + 95;

    if (armorIntact && source === "small") {
      playSfx("shield", { volume: 0.48, pitch: 1.45 });
      this.spawnHitSpark(
        this.sprite.x + Phaser.Math.Between(-45, 45),
        this.sprite.y - Phaser.Math.Between(35, 95),
        0x67e8f9
      );
      if (now - this.lastArmorHintAt > 3600) {
        this.lastArmorHintAt = now;
        this.host.onPopupCallout(this.sprite.x, this.sprite.y - 166, "HEAVY ARMOR! USE DOODLE SLUG!", "#67e8f9");
      }
    } else {
      playSfx("swordHit", { volume: 0.65, pitch: source === "mortar" || source === "kamikaze" ? 0.72 : 0.88 });
      this.spawnHitSpark(
        this.sprite.x + Phaser.Math.Between(-45, 45),
        this.sprite.y - Phaser.Math.Between(35, 95),
        source === "mortar" || source === "kamikaze" ? 0xfb923c : 0xfef08a
      );
      if (armorIntact && (source === "mortar" || source === "kamikaze")) {
        this.host.onPopupCallout(
          this.sprite.x,
          this.sprite.y - 156,
          source === "kamikaze" ? "MASSIVE ARMOR BREACH!" : "ARMOR CRACKED!",
          "#fde047"
        );
      }
    }

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.phase = 2;
      this.phaseArmorUntil = now + 520;
      this.nextAttackAt = Math.min(this.nextAttackAt, now + 550);
      playSfx("explosion", { volume: 0.8, pitch: 0.88 });
      this.host.onPopupCallout(this.sprite.x, this.sprite.y - 162, "ARMOR BREACHED! OVERDRIVE!", "#fb923c");
      if (this.host.cameraMotion() && !this.reducedMotion.matches) {
        this.scene.cameras.main.shake(190, 0.0075);
      }
      this.fireOverdriveCounter(now);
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

    this.host.onGrantScore(1200);
    this.host.onPopupCallout(cx, floor - 146, `${this.plan.name} DESTROYED! +1200`, "#fde047");
    this.host.onSpawnDrop(cx - 42, floor - 34, this.plan.weaponDrop);
    this.host.onSpawnDrop(cx + 42, floor - 34, this.plan.bonusDrop);
    this.host.onShowGoArrow(now);
  }

  private spawnHitSpark(x: number, y: number, color = 0xfef08a) {
    if (this.reducedMotion.matches) return;
    const puff = this.scene.add.circle(x, y, 11, color, 0.92).setDepth(26);
    this.scene.tweens.add({
      targets: puff,
      scale: 2.1,
      alpha: 0,
      duration: 140,
      onComplete: () => puff.destroy()
    });
  }

  private fireOverdriveCounter(now: number) {
    if (!this.plan || !this.sprite || this.defeated) return;
    const tuning = difficultyCombatTuning(this.host.difficulty);
    const dir = this.host.player.x < this.sprite.x ? -1 : 1;
    const muzzleX = this.sprite.x + dir * (this.spriteW * 0.4);
    const muzzleY = this.sprite.y - this.spriteH * 0.62;
    for (const [vxMul, vy] of [[1.0, -40], [1.18, -170], [0.88, -280]] as const) {
      const shot = this.host.projectiles.create(
        muzzleX,
        muzzleY,
        "ms_miniboss_shell"
      ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
      shot
        .setDisplaySize(46, 28)
        .setFlipX(dir < 0)
        .setDepth(18)
        .setData("enemyProjectile", true)
        .setData("damage", 13)
        .setData("bossShotExpiresAt", now + 2600);
      shot.body.setAllowGravity(true).setGravityY(-320).setSize(shot.width * 0.65, shot.height * 0.65, true);
      shot.setVelocity(dir * 420 * vxMul * tuning.projectileSpeedScale, vy);
    }
    playSfx("shipMissile", { volume: 0.58, pitch: 0.95 });
  }

  private fireVolley(now: number) {
    if (!this.plan || !this.sprite) return;
    const tuning = difficultyCombatTuning(this.host.difficulty);
    const dir = this.host.player.x < this.sprite.x ? -1 : 1;
    const muzzleX = this.sprite.x + dir * (this.spriteW * 0.44);
    const muzzleY = this.sprite.y - this.spriteH * 0.66;

    const spawnSalvoBurst = (burstOffsetY: number, speedBonus: number) => {
      if (!this.sprite?.active || this.defeated) return;
      const curDir = this.host.player.x < this.sprite.x ? -1 : 1;
      const mx = this.sprite.x + curDir * (this.spriteW * 0.44);
      const my = this.sprite.y - this.spriteH * 0.66 + burstOffsetY;
      const count = this.phase === 2 ? 3 : 3;
      for (let i = 0; i < count; i++) {
        const speed = (410 + speedBonus + i * 68) * tuning.projectileSpeedScale;
        const vy = (i - 1) * (this.phase === 2 ? 66 : 48);
        const shot = this.host.projectiles.create(
          mx,
          my + i * 11,
          "ms_miniboss_shell"
        ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
        shot
          .setDisplaySize(44, 26)
          .setFlipX(curDir < 0)
          .setDepth(18)
          .setData("enemyProjectile", true)
          .setData("damage", 12)
          .setData("bossShotExpiresAt", this.scene.time.now + 2600);
        shot.body.setAllowGravity(false).setSize(shot.width * 0.65, shot.height * 0.65, true);
        shot.setVelocity(curDir * speed, vy);
      }
      playSfx("explosion", { volume: 0.48, pitch: 1.2 });
    };

    if (this.pendingAttack === "salvo") {
      // Heavy multi-round cannon salvo (3 fanned rounds in Phase 1, double-burst 3+2 in Phase 2!)
      spawnSalvoBurst(0, 0);
      if (this.phase === 2) {
        this.scene.time.delayedCall(260, () => spawnSalvoBurst(-8, 45));
      }
    } else if (this.pendingAttack === "mortar") {
      // Cluster mortar rain (3 shells in Phase 1, 4 shells in Phase 2 to punish standing still!)
      const shots = this.phase === 2 ? 4 : 3;
      const spreads = shots === 4 ? [-175, -55, 65, 185] : [-115, 10, 130];
      for (let i = 0; i < shots; i++) {
        const dx = Phaser.Math.Clamp(this.host.player.x - muzzleX + spreads[i], -620, 620);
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
          .setData("damage", 13)
          .setData("bossShotExpiresAt", now + 2800);
        shot.body.setAllowGravity(true).setGravityY(-310).setSize(shot.width * 0.65, shot.height * 0.65, true);
        shot.setVelocity(dx * 0.98, -370 - i * 32);
      }
      playSfx("shipMissile", { volume: 0.52, pitch: 0.88 });
    }
  }

  update(delta: number, now: number) {
    if (!this.plan || !this.sprite || !this.sprite.active || this.defeated) return;
    const dist = Math.abs(this.host.player.x - this.sprite.x);
    const yDist = Math.abs(this.host.player.y - this.plan.floor);
    const onSamePlane = yDist < 260;
    if (!this.engaged && dist < 460 && onSamePlane) {
      this.engaged = true;
      this.nextAttackAt = now + 620;
      this.host.onPopupCallout(this.sprite.x, this.sprite.y - 154, `${this.plan.name}!`, "#fde047");
      playSfx("bossWarning", { volume: 0.5 });
    }

    // Visual tint, Sonic-style strobe on butt-bomb/heavy impact & Phase 2 damage smoke
    if (now < this.strobeUntil) {
      const step = Math.floor((now - this.strobeStartedAt) / 46) % 3;
      if (step === 0) this.sprite.setTintFill(0xffffff).setAlpha(1);
      else if (step === 1) this.sprite.setTint(0xfff07a).setAlpha(0.75);
      else this.sprite.clearTint().setAlpha(1);
    } else {
      if (this.sprite.alpha !== 1) this.sprite.setAlpha(1);
      if (now < this.flashUntil) this.sprite.setTint(0xfffbeb);
      else if (this.phase === 2) this.sprite.setTint(0xfca5a5);
      else this.sprite.clearTint();
    }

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
    if (!this.engaged || !onSamePlane) return;

    // Face player
    const faceRight = this.host.player.x > this.sprite.x + 12;
    this.sprite.setFlipX(faceRight);

    const dt = delta / 1000;
    const speed = this.phase === 2 ? 145 : 95;
    if (this.state === "patrol") {
      this.sprite.x += this.moveDir * speed * dt;
      if (this.sprite.x <= this.plan.minX) this.moveDir = 1;
      else if (this.sprite.x >= this.plan.maxX) this.moveDir = -1;

      if (now >= this.nextAttackAt && dist < 720) {
        this.attackIndex += 1;
        if (this.phase === 2 && this.attackIndex % 2 === 0) {
          this.pendingAttack = "charge";
          this.chargeDir = faceRight ? 1 : -1;
          this.stateUntil = now + 480;
          this.host.onPopupCallout(this.sprite.x, this.sprite.y - 156, "RAM CHARGE!", "#ef4444");
          playSfx("bossWarning", { volume: 0.45, pitch: 1.25 });
        } else {
          this.pendingAttack = this.attackIndex % 2 === 1 ? "salvo" : "mortar";
          this.stateUntil = now + (this.phase === 2 ? 360 : 480);
          playSfx("ventWarning", { volume: 0.35, pitch: 1.15 });
        }
        this.state = "tell";
      }
    } else if (this.state === "tell") {
      // Clear pulsing cannon telegraph (or red floor charge laser for Phase 2 Ram Charge!)
      const dir = this.pendingAttack === "charge" ? this.chargeDir : faceRight ? 1 : -1;
      const mx = this.sprite.x + dir * (this.spriteW * 0.44);
      const my = this.sprite.y - this.spriteH * 0.66;
      const pulse = 10 + Math.sin(now * 0.032) * 5;
      if (this.pendingAttack === "charge") {
        this.tellGfx
          ?.lineStyle(5, 0xef4444, 0.85)
          .lineBetween(this.sprite.x, this.plan.floor - 28, this.sprite.x + dir * 280, this.plan.floor - 28)
          .fillStyle(0xef4444, 0.72)
          .fillCircle(mx, my, pulse + 3);
      } else {
        this.tellGfx
          ?.fillStyle(0xfef08a, 0.78)
          .fillCircle(mx, my, pulse)
          .lineStyle(3, 0xef4444, 0.95)
          .strokeCircle(mx, my, pulse + 6);
      }
      if (now >= this.stateUntil) {
        if (this.pendingAttack === "charge") {
          this.state = "charge";
          this.stateUntil = now + 760;
          playSfx("explosion", { volume: 0.55, pitch: 0.75 });
          if (this.host.cameraMotion() && !this.reducedMotion.matches) {
            this.scene.cameras.main.shake(120, 0.0045);
          }
        } else {
          this.fireVolley(now);
          this.state = "patrol";
          this.nextAttackAt = now + (this.phase === 2 ? 860 : 1180);
        }
      }
    } else if (this.state === "charge") {
      // High-speed Phase 2 armored ram surge across the siege courtyard!
      const chargeSpeed = 360;
      const chargeMin = this.plan.minX - 180;
      const chargeMax = this.plan.maxX + 60;
      this.sprite.x = Phaser.Math.Clamp(this.sprite.x + this.chargeDir * chargeSpeed * dt, chargeMin, chargeMax);
      if (now >= this.stateUntil || this.sprite.x <= chargeMin + 4 || this.sprite.x >= chargeMax - 4) {
        this.pendingAttack = "salvo";
        this.fireVolley(now);
        this.state = "patrol";
        this.moveDir = -this.chargeDir;
        this.nextAttackAt = now + 900;
      }
    }

    // Update HP bar & label above hull (shows [ARMORED] in Phase 1, [OVERDRIVE] in Phase 2)
    const barTop = this.sprite.y - this.spriteH - 12;
    const statusTag = this.phase === 1 ? " [ARMORED]" : " [OVERDRIVE]";
    this.nameLabel
      ?.setText(`${this.plan.name}${statusTag}`)
      .setColor(this.phase === 1 ? "#67e8f9" : "#fb923c")
      .setPosition(this.sprite.x, barTop - 16)
      .setVisible(true);
    const barW = 166;
    const ratio = Phaser.Math.Clamp(this.hp / this.maxHp, 0, 1);
    this.hpBar?.clear();
    this.hpBar
      ?.fillStyle(0x181326, 0.94)
      .fillRoundedRect(this.sprite.x - barW / 2 - 2, barTop, barW + 4, 13, 5)
      .lineStyle(2, this.phase === 1 ? 0x67e8f9 : 0xef4444, 0.95)
      .strokeRoundedRect(this.sprite.x - barW / 2 - 2, barTop, barW + 4, 13, 5)
      .fillStyle(this.phase === 2 ? 0xef4444 : 0x38bdf8)
      .fillRoundedRect(this.sprite.x - barW / 2, barTop + 2, barW * ratio, 9, 3);
  }

  read(): MiniBossSnapshot | null {
    if (!this.plan) return null;
    return {
      id: this.plan.id,
      name: this.plan.name,
      x: Math.round(this.sprite?.x ?? this.plan.x),
      floor: this.plan.floor,
      hp: Math.round(this.hp * 10) / 10,
      maxHp: this.maxHp,
      phase: this.phase,
      armored: this.phase === 1,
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
