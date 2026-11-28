import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";
import { shiftBridgeX } from "./bridgeChasms";
import { spawnShellCasing, type AimVector } from "./metalSlugCombat";

export interface DoodleSlugPlan {
  id: string;
  level: number;
  x: number;
  floor: number;
}

export function doodleSlugForLevel(level: number): DoodleSlugPlan | null {
  const mk = (id: string, x: number, floor: number): DoodleSlugPlan => ({
    id,
    level,
    x: shiftBridgeX(level, x),
    floor
  });
  if (level === 1) return mk("l1-doodle-slug", 8070, 480);
  if (level === 2) return mk("l2-doodle-slug", 7680, 480);
  if (level === 3) return mk("l3-doodle-slug", 5540, 520);
  if (level === 4) return mk("l4-doodle-slug", 6820, 520);
  if (level === 6) return mk("l6-doodle-slug", 5620, 520);
  return null;
}

export interface DoodleSlugHost {
  player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  projectiles: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  platforms: Phaser.Physics.Arcade.StaticGroup;
  isXGod: boolean;
  cameraMotion: () => boolean;
  onDamageEnemy: (enemy: Phaser.Physics.Arcade.Sprite, damage: number, isBlast: boolean) => boolean;
  onExplosion: (x: number, y: number, radius: number, damage: number) => void;
  onPopupCallout: (x: number, y: number, text: string, color: string) => void;
  onTriggerHitStop: (ms: number) => void;
}

export interface DoodleSlugSnapshot {
  id: string;
  available: boolean;
  piloted: boolean;
  ejected: boolean;
  hull: number;
  maxHull: number;
  x: number;
  floor: number;
  vulcanShots: number;
  mortarsFired: number;
}

interface ActiveMortar {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  detonated: boolean;
  expiresAt: number;
}

function ensureFallbackSlugTextures(scene: Phaser.Scene) {
  if (!scene.textures.exists("ms_doodle_slug_idle")) {
    const g = scene.add.graphics();
    g.fillStyle(0x181326).fillRoundedRect(8, 72, 134, 34, 14);
    g.fillStyle(0x38bdf8).fillRoundedRect(18, 30, 110, 48, 12);
    g.fillStyle(0xfde047).fillRect(24, 52, 98, 10);
    g.generateTexture("ms_doodle_slug_idle", 150, 114);
    g.destroy();
  }
  if (!scene.textures.exists("ms_doodle_slug_piloted")) {
    const g = scene.add.graphics();
    g.fillStyle(0x181326).fillRoundedRect(8, 72, 134, 34, 14);
    g.fillStyle(0x38bdf8).fillRoundedRect(18, 30, 110, 48, 12);
    g.fillStyle(0xa3e635).fillCircle(74, 24, 18);
    g.generateTexture("ms_doodle_slug_piloted", 150, 114);
    g.destroy();
  }
  if (!scene.textures.exists("ms_doodle_slug_mortar")) {
    const g = scene.add.graphics();
    g.fillStyle(0x181326).fillCircle(18, 16, 14);
    g.fillStyle(0x38bdf8).fillCircle(18, 16, 10);
    g.fillStyle(0xfde047).fillCircle(20, 14, 5);
    g.generateTexture("ms_doodle_slug_mortar", 38, 32);
    g.destroy();
  }
  if (!scene.textures.exists("ms_doodle_slug_wreck")) {
    const g = scene.add.graphics();
    g.fillStyle(0x334155).fillRoundedRect(14, 62, 122, 42, 10);
    g.generateTexture("ms_doodle_slug_wreck", 150, 114);
    g.destroy();
  }
}

/**
 * Rideable Metal Slug x Doodle Tank ("Doodle Slug").
 * Features armored 3-hit hull, 8-way aimable twin vulcan rapid-cannon,
 * arcing heavy Ink Mortar cannon, and kamikaze Emergency Eject!
 */
export class DoodleSlugRuntime {
  readonly plan: DoodleSlugPlan | null;
  private sprite: Phaser.GameObjects.Image | null = null;
  private prompt: Phaser.GameObjects.Text | null = null;
  private hudText: Phaser.GameObjects.Text | null = null;
  private beaconGfx: Phaser.GameObjects.Graphics | null = null;
  private mortars: ActiveMortar[] = [];
  private mortarGroup: Phaser.Physics.Arcade.Group;

  private piloted = false;
  private ejected = false;
  private destroyed = false;
  private hull = 3;
  private readonly maxHull = 3;
  private facing = 1;
  private lastVulcanAt = -9999;
  private lastMortarAt = -9999;
  private armorInvulnUntil = -9999;
  private ejectInvulnUntil = -9999;
  private boardGraceUntil = -9999;
  private vulcanFlip = 1;
  private vulcanShots = 0;
  private mortarsFired = 0;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private scene: Phaser.Scene,
    level: number,
    viewportWidth: number,
    private host: DoodleSlugHost
  ) {
    this.plan = doodleSlugForLevel(level);
    this.mortarGroup = scene.physics.add.group();
    if (!this.plan) return;

    ensureFallbackSlugTextures(scene);

    this.sprite = scene.add
      .image(this.plan.x, this.plan.floor + 2, "ms_doodle_slug_idle")
      .setOrigin(0.5, 1)
      .setDisplaySize(148, 120)
      .setDepth(14);

    this.beaconGfx = scene.add.graphics().setDepth(13.5);
    this.prompt = scene.add
      .text(this.plan.x, this.plan.floor - 138, "PRESS [E] TO PILOT!", {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "20px",
        color: "#67e8f9",
        stroke: "#181326",
        strokeThickness: 5
      })
      .setOrigin(0.5)
      .setDepth(21)
      .setVisible(false);

    this.hudText = scene.add
      .text(viewportWidth / 2, 54, "", {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "20px",
        color: "#67e8f9",
        stroke: "#181326",
        strokeThickness: 5,
        align: "center"
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(86)
      .setVisible(false);

    // Mortar detonates on enemy or solid ground contact
    scene.physics.add.overlap(this.mortarGroup, host.enemies, (mObj) => {
      const m = this.mortars.find((e) => e.sprite === mObj && !e.detonated);
      if (m) this.detonateMortar(m);
    });
    scene.physics.add.collider(this.mortarGroup, host.platforms, (mObj) => {
      const m = this.mortars.find((e) => e.sprite === mObj && !e.detonated);
      if (m) this.detonateMortar(m);
    });
  }

  get isPiloted() {
    return this.piloted;
  }

  isEjectInvulnerable(now: number): boolean {
    return now < this.ejectInvulnUntil;
  }

  isNearParked(playerX: number, playerY: number): boolean {
    if (!this.plan || !this.sprite || this.piloted || this.ejected || this.destroyed) return false;
    return Math.abs(playerX - this.sprite.x) <= 95 && Math.abs(playerY - this.plan.floor) <= 105;
  }

  resize(width: number) {
    this.hudText?.setX(width / 2);
  }

  tryBoard(now: number): boolean {
    if (!this.plan || !this.sprite || this.piloted || this.ejected || this.destroyed) return false;
    const pBody = this.host.player.body as Phaser.Physics.Arcade.Body;
    if (!this.isNearParked(this.host.player.x, pBody.bottom)) return false;

    this.piloted = true;
    this.boardGraceUntil = now + 360;
    this.host.player.setVisible(false);
    this.sprite.setTexture("ms_doodle_slug_piloted").setDisplaySize(156, 126).setDepth(15);
    this.prompt?.setVisible(false);
    this.beaconGfx?.clear();

    playSfx("powerup", { volume: 0.78, pitch: 0.9 });
    playSfx("spring", { volume: 0.52, pitch: 0.85 });
    this.host.onPopupCallout(this.sprite.x, this.sprite.y - 140, "DOODLE SLUG READY!", "#67e8f9");
    this.refreshHud(now);
    return true;
  }

  fireVulcan(facing: number, aim: AimVector, now: number): boolean {
    if (!this.piloted || !this.sprite) return false;
    if (now - this.lastVulcanAt < 115) return false;
    this.lastVulcanAt = now;
    this.facing = facing >= 0 ? 1 : -1;
    this.vulcanFlip = -this.vulcanFlip;

    const muzzleX = this.sprite.x + (aim.mode === "up" ? this.facing * 12 : this.facing * 72);
    const muzzleY = this.sprite.y - (aim.mode === "up" ? 114 : 62) + this.vulcanFlip * 7;
    const speed = 830;

    const boltTex = this.scene.textures.exists("ms_bolt_rapid") ? "ms_bolt_rapid" : "player_ink_shot";
    const bolt = this.host.projectiles.create(
      muzzleX,
      muzzleY,
      boltTex
    ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    bolt
      .setTint(this.vulcanFlip > 0 ? 0x67e8f9 : 0xfde047)
      .setData("damage", 2.5)
      .setData("playerShotExpiresAt", now + 950)
      .setData("inkShot", true)
      .setDepth(22)
      .setRotation(aim.angle)
      .setVelocity(aim.dx * speed, aim.dy * speed);
    (bolt.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setSize(32, 14, true);

    const flash = this.scene.add
      .ellipse(muzzleX, muzzleY, 34, 24, 0x67e8f9, 0.9)
      .setDepth(23);
    this.scene.tweens.add({
      targets: flash,
      scaleX: 1.6,
      scaleY: 0.35,
      alpha: 0,
      duration: 80,
      onComplete: () => flash.destroy()
    });
    spawnShellCasing(this.scene, this.sprite.x - this.facing * 8, muzzleY - 12, this.facing, this.reducedMotion.matches);
    playSfx("blaster", { volume: 0.44, pitch: this.vulcanFlip > 0 ? 1.28 : 1.14 });
    this.vulcanShots += 1;
    return true;
  }

  fireMortar(facing: number, now: number): boolean {
    if (!this.piloted || !this.sprite) return false;
    if (now < this.boardGraceUntil || now - this.lastMortarAt < 1350) return false;
    this.lastMortarAt = now;
    this.facing = facing >= 0 ? 1 : -1;

    const sx = this.sprite.x + this.facing * 56;
    const sy = this.sprite.y - 88;
    const shell = this.mortarGroup.create(
      sx,
      sy,
      "ms_doodle_slug_mortar"
    ) as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    shell
      .setDisplaySize(52, 36)
      .setFlipX(this.facing < 0)
      .setDepth(23);
    shell.body.setAllowGravity(true).setGravityY(-180).setSize(34, 24, true);
    shell.setVelocity(this.facing * 480, -290);

    playSfx("shipMissile", { volume: 0.65, pitch: 0.85 });
    playSfx("explosion", { volume: 0.35, pitch: 1.45 });
    if (this.host.cameraMotion() && !this.reducedMotion.matches) {
      this.scene.cameras.main.shake(95, 0.0045);
    }

    this.mortars.push({ sprite: shell, detonated: false, expiresAt: now + 2600 });
    this.mortarsFired += 1;
    this.refreshHud(now);
    return true;
  }

  private detonateMortar(entry: ActiveMortar) {
    if (entry.detonated || !entry.sprite.active) return;
    entry.detonated = true;
    const x = entry.sprite.x;
    const y = entry.sprite.y;
    entry.sprite.destroy();
    this.mortars = this.mortars.filter((m) => m !== entry);
    this.triggerBlast(x, y, 215, 10, 0x38bdf8, 52);
  }

  absorbHit(now: number): boolean {
    if (!this.piloted) return false;
    if (now < this.armorInvulnUntil) return true;
    this.armorInvulnUntil = now + 680;
    this.hull = Math.max(0, this.hull - 1);
    playSfx("shield", { volume: 0.65, pitch: 0.72 });
    if (this.host.cameraMotion() && !this.reducedMotion.matches) {
      this.scene.cameras.main.shake(125, 0.006);
    }
    this.sprite?.setTint(0xfca5a5);
    this.scene.time.delayedCall(120, () => {
      if (this.sprite?.active) this.sprite.clearTint();
    });
    this.refreshHud(now);

    if (this.hull <= 0) {
      this.eject(this.facing, now);
    }
    return true;
  }

  eject(facing: number, now: number): boolean {
    if (!this.piloted || !this.sprite) return false;
    if (now < this.boardGraceUntil && this.hull > 0) return false;

    this.piloted = false;
    this.ejected = true;
    this.ejectInvulnUntil = now + 1150;
    this.facing = facing >= 0 ? 1 : -1;
    this.hudText?.setVisible(false);

    // Hero leaps cleanly out of the cockpit with brief invulnerability!
    const pBody = this.host.player.body as Phaser.Physics.Arcade.Body;
    this.host.player.setVisible(true).setAlpha(1);
    pBody.setVelocity(-this.facing * 185, -450);

    playSfx("spring", { volume: 0.72, pitch: 1.15 });
    this.host.onPopupCallout(this.sprite.x, this.sprite.y - 140, "EJECT! KAMIKAZE SLUG!", "#fde047");

    // Empty Doodle Slug charges forward & self-destructs into enemies!
    const tank = this.sprite;
    tank.setTexture("ms_doodle_slug_idle").setTint(0xfde047);
    const chargeTargetX = tank.x + this.facing * 155;
    this.scene.tweens.add({
      targets: tank,
      x: chargeTargetX,
      duration: 300,
      ease: "quad.in",
      onComplete: () => {
        if (!this.scene.sys.isActive() || !tank.active) return;
        this.destroyed = true;
        this.triggerBlast(tank.x, tank.y - 54, 245, 12, 0xff9f1c, 78);
        tank.setTexture("ms_doodle_slug_wreck").clearTint().setDisplaySize(148, 108).setDepth(10);
        this.scene.tweens.add({
          targets: tank,
          alpha: 0,
          delay: 1400,
          duration: 500,
          onComplete: () => tank.destroy()
        });
      }
    });
    return true;
  }

  private triggerBlast(x: number, y: number, radius: number, damage: number, color: number, hitStopMs: number) {
    playSfx("explosion", { volume: 0.9, pitch: 0.76 });
    this.host.onTriggerHitStop(hitStopMs);
    if (this.host.cameraMotion() && !this.reducedMotion.matches) {
      this.scene.cameras.main.shake(210, 0.0095);
    }

    const ring = this.scene.add
      .circle(x, y, radius * 0.22, color, 0.84)
      .setStrokeStyle(5, 0xfffbeb, 0.95)
      .setDepth(27);
    this.scene.tweens.add({
      targets: ring,
      scale: 4.3,
      alpha: 0,
      duration: 310,
      ease: "quad.out",
      onComplete: () => ring.destroy()
    });

    for (const child of [...this.host.enemies.getChildren()]) {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active || Number(enemy.getData("hp")) <= 0) continue;
      const body = enemy.body as Phaser.Physics.Arcade.Body;
      if (Phaser.Math.Distance.Between(x, y, body.center.x, body.center.y) <= radius) {
        this.host.onDamageEnemy(enemy, damage, true);
      }
    }
    this.host.onExplosion(x, y, radius, damage);
  }

  private refreshHud(now: number) {
    if (!this.hudText) return;
    if (!this.piloted) {
      this.hudText.setVisible(false);
      return;
    }
    const cd = Math.max(0, this.lastMortarAt + 1350 - now);
    const mortarTag = cd <= 0 ? "[G] MORTAR READY" : `MORTAR ${(cd / 1000).toFixed(1)}s`;
    this.hudText
      .setText(
        `DOODLE SLUG  ${"●".repeat(this.hull)}${"○".repeat(this.maxHull - this.hull)}   ·   [SPACE] VULCAN   ·   ${mortarTag}   ·   [SHIFT] EJECT`
      )
      .setColor(this.hull <= 1 ? "#fca5a5" : "#67e8f9")
      .setVisible(true);
  }

  update(facing: number, now: number) {
    // Expire stray mortars
    for (const m of [...this.mortars]) {
      if (m.detonated || !m.sprite.active) continue;
      if (now >= m.expiresAt || m.sprite.y > 900) {
        this.detonateMortar(m);
      }
    }

    if (!this.plan || !this.sprite || !this.sprite.active) return;

    if (this.piloted) {
      this.facing = facing >= 0 ? 1 : -1;
      const pBody = this.host.player.body as Phaser.Physics.Arcade.Body;
      const bob = !this.reducedMotion.matches && Math.abs(pBody.velocity.x) > 30 ? Math.sin(now * 0.03) * 2.5 : 0;
      this.sprite
        .setPosition(this.host.player.x, pBody.bottom + 2 + bob)
        .setFlipX(this.facing < 0);

      if (now < this.armorInvulnUntil) {
        this.sprite.setAlpha(Math.floor(now / 65) % 2 === 0 ? 0.55 : 1);
      } else {
        this.sprite.setAlpha(1);
      }
      this.refreshHud(now);
      return;
    }

    if (!this.ejected && !this.destroyed) {
      const pBody = this.host.player.body as Phaser.Physics.Arcade.Body;
      const near = Math.abs(this.host.player.x - this.sprite.x) < 420;
      const inBoardRange = this.isNearParked(this.host.player.x, pBody.bottom);
      this.prompt?.setVisible(near);
      if (near && this.prompt) {
        this.prompt
          .setText(inBoardRange ? "PRESS [E] TO PILOT!" : "DOODLE SLUG AHEAD!")
          .setColor(inBoardRange ? "#fde047" : "#67e8f9")
          .setY(this.plan.floor - 138 + (this.reducedMotion.matches ? 0 : Math.sin(now * 0.007) * 4));
      }
      this.beaconGfx?.clear();
      if (near && this.beaconGfx) {
        const pulse = 0.25 + (Math.sin(now * 0.008) * 0.5 + 0.5) * 0.35;
        this.beaconGfx
          .lineStyle(3, 0x67e8f9, pulse)
          .strokeEllipse(this.sprite.x, this.plan.floor - 2, 138, 20);
      }
    }
  }

  read(): DoodleSlugSnapshot | null {
    if (!this.plan) return null;
    return {
      id: this.plan.id,
      available: !this.piloted && !this.ejected && !this.destroyed,
      piloted: this.piloted,
      ejected: this.ejected,
      hull: this.hull,
      maxHull: this.maxHull,
      x: Math.round(this.sprite?.x ?? this.plan.x),
      floor: this.plan.floor,
      vulcanShots: this.vulcanShots,
      mortarsFired: this.mortarsFired
    };
  }

  destroy() {
    this.piloted = false;
    this.sprite?.destroy();
    this.prompt?.destroy();
    this.hudText?.destroy();
    this.beaconGfx?.destroy();
    for (const m of this.mortars) if (m.sprite.active) m.sprite.destroy();
    this.mortars = [];
    this.mortarGroup.clear(true, true);
  }
}
