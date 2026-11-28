import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";

export const XGOD_DASH = {
  speed: 650,
  durationMs: 210,
  invulnMs: 250,
  cooldownMs: 720,
  counterWindowMs: 560
} as const;

export interface XGodDashSnapshot {
  active: boolean;
  invulnerable: boolean;
  cooldownRemainingMs: number;
  counterWindowMs: number;
  dashesUsed: number;
  airDashAvailable: boolean;
}

/**
 * X-God flagship evasive mobility: fast ground combat slide-dash and 1-per-jump
 * air-dash with full invulnerability frames, ink afterimages, and a post-dash
 * Counter-Shot bonus window.
 */
export class XGodDashController {
  private activeUntil = -9999;
  private invulnUntil = -9999;
  private readyAt = -9999;
  private counterUntil = -9999;
  private nextGhostAt = -9999;
  private direction = 1;
  private airDashUsed = false;
  private dashesUsed = 0;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private scene: Phaser.Scene) {}

  isActive(now: number): boolean {
    return now < this.activeUntil;
  }

  isInvulnerable(now: number): boolean {
    return now < this.invulnUntil;
  }

  consumeCounterBonus(now: number): boolean {
    if (now >= this.counterUntil) return false;
    this.counterUntil = -9999;
    return true;
  }

  cooldownRemaining(now: number): number {
    return Math.max(0, Math.round(this.readyAt - now));
  }

  onGrounded() {
    this.airDashUsed = false;
  }

  cancel() {
    this.activeUntil = -9999;
    this.invulnUntil = -9999;
  }

  trigger(
    player: Phaser.Physics.Arcade.Sprite,
    facing: number,
    grounded: boolean,
    now: number
  ): boolean {
    if (now < this.readyAt || now < this.activeUntil) return false;
    if (!grounded && this.airDashUsed) return false;

    this.direction = facing >= 0 ? 1 : -1;
    this.activeUntil = now + XGOD_DASH.durationMs;
    this.invulnUntil = now + XGOD_DASH.invulnMs;
    this.readyAt = now + XGOD_DASH.cooldownMs;
    this.counterUntil = this.activeUntil + XGOD_DASH.counterWindowMs;
    this.nextGhostAt = now;
    if (!grounded) this.airDashUsed = true;
    this.dashesUsed += 1;

    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(this.direction * XGOD_DASH.speed, grounded ? 0 : -45);

    playSfx("teleport", { volume: 0.45, pitch: 1.38 });
    this.spawnBurst(player.x, body.bottom - 14, this.direction);
    return true;
  }

  update(player: Phaser.Physics.Arcade.Sprite, grounded: boolean, now: number) {
    if (grounded && now >= this.activeUntil) {
      this.airDashUsed = false;
    }
    if (now >= this.activeUntil) return;

    const body = player.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(this.direction * XGOD_DASH.speed);
    if (!grounded) {
      body.setVelocityY(Math.min(body.velocity.y, 20));
    }

    if (!this.reducedMotion.matches && now >= this.nextGhostAt) {
      this.nextGhostAt = now + 42;
      this.spawnAfterimage(player);
    }
  }

  private spawnAfterimage(player: Phaser.Physics.Arcade.Sprite) {
    const ghost = this.scene.add
      .sprite(player.x, player.y, player.texture.key, player.frame.name)
      .setOrigin(player.originX, player.originY)
      .setScale(player.scaleX, player.scaleY)
      .setFlipX(player.flipX)
      .setDepth(player.depth - 0.5)
      .setTintFill(this.dashesUsed % 2 === 0 ? 0x67e8f9 : 0xfde047)
      .setAlpha(0.55);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: ghost.scaleX * 1.04,
      duration: 185,
      ease: "quad.out",
      onComplete: () => ghost.destroy()
    });
  }

  private spawnBurst(x: number, y: number, dir: number) {
    if (this.reducedMotion.matches) return;
    for (let i = 0; i < 6; i++) {
      const puff = this.scene.add
        .circle(
          x - dir * Phaser.Math.Between(6, 20),
          y - Phaser.Math.Between(0, 22),
          Phaser.Math.Between(5, 10),
          i % 2 === 0 ? 0xfffbeb : 0x67e8f9,
          0.8
        )
        .setDepth(16);
      this.scene.tweens.add({
        targets: puff,
        x: puff.x - dir * Phaser.Math.Between(24, 58),
        y: puff.y - Phaser.Math.Between(4, 18),
        scale: 0.25,
        alpha: 0,
        duration: 210,
        ease: "quad.out",
        onComplete: () => puff.destroy()
      });
    }
  }

  read(now: number): XGodDashSnapshot {
    return {
      active: now < this.activeUntil,
      invulnerable: now < this.invulnUntil,
      cooldownRemainingMs: this.cooldownRemaining(now),
      counterWindowMs: Math.max(0, Math.round(this.counterUntil - now)),
      dashesUsed: this.dashesUsed,
      airDashAvailable: !this.airDashUsed
    };
  }
}
