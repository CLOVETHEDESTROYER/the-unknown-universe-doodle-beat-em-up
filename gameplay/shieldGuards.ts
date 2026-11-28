import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";

/**
 * Tactical Armored Shield-Guards: heavy enemies in key strongpoints carry a
 * frontal ink riot-shield that deflects light frontal blaster fire, rewarding
 * flanking with X-God's Ink Dash, grenades, charged shots, or close-quarters slash.
 */
export function equipShieldGuard(enemy: Phaser.Physics.Arcade.Sprite, hp = 5) {
  enemy.setData("shielded", true).setData("shieldHp", hp).setData("shieldMaxHp", hp);
}

export function isEnemyShielded(enemy: Phaser.Physics.Arcade.Sprite): boolean {
  return Boolean(enemy.getData("shielded")) && Number(enemy.getData("shieldHp") ?? 0) > 0;
}

/**
 * Checks whether an incoming hit is blocked by the enemy's frontal shield.
 * Heavy blasts, charged shots, stomps, close-quarters melee, or flanking from behind
 * shatter or bypass the shield cleanly!
 */
export function resolveShieldHit(
  scene: Phaser.Scene,
  enemy: Phaser.Physics.Arcade.Sprite,
  playerX: number,
  options: { isLightShot: boolean; isStomp: boolean; isBlast: boolean; isHeavyOrMelee: boolean }
): { blocked: boolean; broken: boolean; damageMultiplier: number } {
  if (!isEnemyShielded(enemy)) {
    return { blocked: false, broken: false, damageMultiplier: 1 };
  }

  const enemyFacesRight = !enemy.flipX;
  const playerInFront = enemyFacesRight ? playerX >= enemy.x - 10 : playerX <= enemy.x + 10;

  // Flanking behind a shielded guard deals bonus 1.5x backstab damage & shatters guard!
  if (!playerInFront) {
    breakShield(scene, enemy, "FLANK BREAK!");
    return { blocked: false, broken: true, damageMultiplier: 1.5 };
  }

  // Grenades, explosions, stomps, charged shots, or close-quarters slashes shatter shields!
  if (options.isBlast || options.isStomp || options.isHeavyOrMelee) {
    breakShield(scene, enemy, "GUARD BROKEN!");
    return { blocked: false, broken: true, damageMultiplier: 1.25 };
  }

  // Frontal light blaster shot is deflected with reduced chip damage and cracks the shield
  if (options.isLightShot) {
    const nextHp = Math.max(0, Number(enemy.getData("shieldHp") ?? 1) - 1);
    enemy.setData("shieldHp", nextHp);
    const eBody = enemy.body as Phaser.Physics.Arcade.Body;
    const dir = enemyFacesRight ? 1 : -1;
    const sparkX = eBody.center.x + dir * (eBody.width * 0.45 + 10);
    const sparkY = eBody.center.y - 6;

    playSfx("shield", { volume: 0.42, pitch: 1.35 });
    const spark = scene.add
      .circle(sparkX, sparkY, 12, 0x93c5fd, 0.85)
      .setStrokeStyle(3, 0xffffff, 0.95)
      .setDepth(26);
    scene.tweens.add({
      targets: spark,
      scale: 2.1,
      alpha: 0,
      duration: 150,
      onComplete: () => spark.destroy()
    });

    if (nextHp <= 0) {
      breakShield(scene, enemy, "SHIELD SHATTERED!");
      return { blocked: false, broken: true, damageMultiplier: 1 };
    }

    const now = scene.time.now;
    if (now >= Number(enemy.getData("blockPopUntil") ?? 0)) {
      enemy.setData("blockPopUntil", now + 450);
      const pop = scene.add
        .text(sparkX, sparkY - 22, "BLOCKED!", {
          fontFamily: "Gochi Hand, sans-serif",
          fontSize: "17px",
          color: "#93c5fd",
          stroke: "#172554",
          strokeThickness: 4
        })
        .setOrigin(0.5)
        .setDepth(28);
      scene.tweens.add({
        targets: pop,
        y: pop.y - 24,
        alpha: 0,
        duration: 420,
        onComplete: () => pop.destroy()
      });
    }
    return { blocked: true, broken: false, damageMultiplier: 0.35 };
  }

  return { blocked: false, broken: false, damageMultiplier: 1 };
}

function breakShield(scene: Phaser.Scene, enemy: Phaser.Physics.Arcade.Sprite, label: string) {
  enemy.setData("shielded", false).setData("shieldHp", 0);
  const eBody = enemy.body as Phaser.Physics.Arcade.Body;
  playSfx("explosion", { volume: 0.48, pitch: 1.35 });
  const ring = scene.add
    .circle(eBody.center.x, eBody.center.y, 18, 0x60a5fa, 0.6)
    .setStrokeStyle(4, 0xfef08a, 0.95)
    .setDepth(26);
  scene.tweens.add({
    targets: ring,
    scale: 2.8,
    alpha: 0,
    duration: 220,
    onComplete: () => ring.destroy()
  });

  const pop = scene.add
    .text(eBody.center.x, eBody.top - 16, label, {
      fontFamily: "Gochi Hand, sans-serif",
      fontSize: "21px",
      color: "#fde047",
      stroke: "#181326",
      strokeThickness: 5
    })
    .setOrigin(0.5)
    .setDepth(29);
  scene.tweens.add({
    targets: pop,
    y: pop.y - 34,
    alpha: 0,
    duration: 560,
    onComplete: () => pop.destroy()
  });
}

/** Draws hand-drawn riot-shields (or crisp inked fallback) on all active shielded enemies. */
export function drawShieldOverlays(
  g: Phaser.GameObjects.Graphics,
  enemies: Phaser.Physics.Arcade.Group,
  now: number
) {
  g.clear();
  const scene = g.scene;
  const hasSprite = scene.textures.exists("ms_riot_shield");
  let pool = scene.data.get("shieldSpritePool") as Map<Phaser.Physics.Arcade.Sprite, Phaser.GameObjects.Image> | undefined;
  if (hasSprite && !pool) {
    pool = new Map();
    scene.data.set("shieldSpritePool", pool);
    scene.events.once("shutdown", () => {
      pool?.forEach((img) => img.destroy());
      pool?.clear();
    });
  }

  const seen = new Set<Phaser.Physics.Arcade.Sprite>();
  for (const child of enemies.getChildren()) {
    const enemy = child as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active || !isEnemyShielded(enemy)) continue;
    seen.add(enemy);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    const dir = enemy.flipX ? -1 : 1;
    const sx = body.center.x + dir * (body.width * 0.46 + 10);
    const sy = body.center.y - 4;
    const sh = Math.min(92, Math.max(54, body.height * 0.84));
    const hpRatio = Number(enemy.getData("shieldHp") ?? 1) / Math.max(1, Number(enemy.getData("shieldMaxHp") ?? 5));

    if (hasSprite && pool) {
      let img = pool.get(enemy);
      if (!img || !img.active) {
        img = scene.add.image(sx, sy, "ms_riot_shield").setDepth(17);
        pool.set(enemy, img);
      }
      const sw = Math.round(sh * 0.56);
      img.setPosition(sx, sy).setDisplaySize(sw, sh).setFlipX(dir < 0).setVisible(true);
      if (hpRatio <= 0.4) img.setTint(0xfde68a);
      else img.clearTint();
      continue;
    }

    const sw = 16;
    const pulse = 0.72 + Math.sin(now * 0.008) * 0.14;
    g.fillStyle(0x172554, 0.86)
      .fillRoundedRect(sx - sw / 2, sy - sh / 2, sw, sh, 6)
      .fillStyle(hpRatio > 0.4 ? 0x38bdf8 : 0xfbbf24, pulse)
      .fillRoundedRect(sx - sw / 2 + 3, sy - sh / 2 + 4, sw - 6, sh - 8, 4)
      .lineStyle(3, 0x0f172a, 0.95)
      .strokeRoundedRect(sx - sw / 2, sy - sh / 2, sw, sh, 6)
      .lineStyle(2, 0xe0f2fe, 0.9)
      .lineBetween(sx + dir * 2, sy - sh * 0.28, sx + dir * 2, sy + sh * 0.28);
  }

  if (pool) {
    for (const [enemy, img] of pool.entries()) {
      if (!seen.has(enemy)) {
        if (img.active) img.destroy();
        pool.delete(enemy);
      }
    }
  }
}
