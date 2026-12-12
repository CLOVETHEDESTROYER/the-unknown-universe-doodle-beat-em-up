import Phaser from "phaser";
import { playSfx } from "../audio/gameAudio";
import type { BattlefieldDropKind } from "./battlefieldLayouts";
import { authoredGroundX } from "./campaignRouteCoordinates";

export interface CaptiveRescuePlan {
  id: string;
  x: number;
  floor: number;
  name: string;
  drop: BattlefieldDropKind;
}

export function captivesForLevel(level: number): CaptiveRescuePlan[] {
  const shift = (list: CaptiveRescuePlan[]) => list.map((c) => ({ ...c, x: authoredGroundX(level, c.x) }));
  if (level === 1) {
    return shift([
      { id: "l1-pow-1", x: 1460, floor: 480, name: "SKETCH PAL", drop: "fan" },
      { id: "l1-pow-2", x: 5620, floor: 480, name: "DOODLE SCOUT", drop: "grenades" },
      { id: "l1-pow-3", x: 8660, floor: 480, name: "INK TECH", drop: "homing" }
    ]);
  }
  if (level === 2) {
    return shift([
      { id: "l2-pow-1", x: 3480, floor: 480, name: "CRYPT SCOUT", drop: "rapid" },
      { id: "l2-pow-2", x: 7540, floor: 480, name: "LANTERN PAL", drop: "grenades" }
    ]);
  }
  if (level === 3) {
    return shift([
      { id: "l3-pow-1", x: 1580, floor: 520, name: "FORGE PAL", drop: "fan" },
      { id: "l3-pow-2", x: 5440, floor: 520, name: "EMBER SCOUT", drop: "homing" }
    ]);
  }
  if (level === 4) {
    return shift([
      { id: "l4-pow-1", x: 1680, floor: 520, name: "GROVE PAL", drop: "rapid" },
      { id: "l4-pow-2", x: 7000, floor: 520, name: "MOON SCOUT", drop: "grenades" }
    ]);
  }
  if (level === 6) {
    return shift([
      { id: "l6-pow-1", x: 1620, floor: 520, name: "STAR PAL", drop: "fan" },
      { id: "l6-pow-2", x: 5520, floor: 520, name: "VOID SCOUT", drop: "homing" }
    ]);
  }
  return [];
}

interface CaptiveEntry {
  plan: CaptiveRescuePlan;
  hp: number;
  rescued: boolean;
  hitTarget: Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
  ally: Phaser.GameObjects.Image;
  cage: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
  prompt: Phaser.GameObjects.Text;
  phase: number;
}

export interface CaptiveRescueHost {
  player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  onGrantScore: (points: number) => void;
  onSpawnDrop: (x: number, y: number, kind: BattlefieldDropKind) => void;
  onPopupCallout: (x: number, y: number, text: string, color: string) => void;
}

function ensureCaptiveTexture(scene: Phaser.Scene) {
  if (scene.textures.exists("ms_captive_ally")) return;
  const g = scene.add.graphics();
  // Hand-drawn friendly Doodle Ally silhouette with scarf/headband & thick ink outline
  g.fillStyle(0x1b1526)
    .fillRoundedRect(14, 30, 36, 30, 10)
    .fillCircle(32, 22, 17);
  g.fillStyle(0xfef3c7).fillCircle(32, 22, 13.5);
  // Star headband
  g.fillStyle(0x38bdf8).fillRect(18, 12, 28, 6);
  g.fillStyle(0xfde047).fillCircle(32, 15, 3.5);
  // Friendly eyes & smile
  g.fillStyle(0x1b1526)
    .fillCircle(27, 23, 2.3)
    .fillCircle(37, 23, 2.3)
    .lineStyle(2, 0x1b1526)
    .lineBetween(28, 28, 36, 28);
  // Tunic & boots
  g.fillStyle(0x34d399).fillRoundedRect(18, 34, 28, 22, 7);
  g.fillStyle(0xfbbf24).fillRect(18, 46, 28, 4);
  g.fillStyle(0x1b1526)
    .fillRoundedRect(18, 56, 11, 12, 4)
    .fillRoundedRect(35, 56, 11, 12, 4);
  g.generateTexture("ms_captive_ally", 64, 72);
  g.destroy();
}

export class CaptiveRescueRuntime {
  private entries: CaptiveEntry[] = [];
  private rescuedCount = 0;
  private hudText: Phaser.GameObjects.Text;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    private scene: Phaser.Scene,
    level: number,
    switchGroup: Phaser.Physics.Arcade.StaticGroup,
    private host: CaptiveRescueHost
  ) {
    ensureCaptiveTexture(scene);
    const plans = captivesForLevel(level);

    for (const [i, plan] of plans.entries()) {
      const hitTarget = switchGroup.create(
        plan.x,
        plan.floor - 44,
        "ms_hit_proxy"
      ) as Phaser.Types.Physics.Arcade.SpriteWithStaticBody;
      hitTarget
        .setDisplaySize(76, 88)
        .setAlpha(0)
        .setData("setPieceKind", "captive")
        .setData("setPieceId", plan.id);
      hitTarget.refreshBody();
      const body = hitTarget.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(76, 88, false);
      body.position.set(plan.x - 38, plan.floor - 88);
      body.updateCenter();

      const ally = scene.add
        .image(plan.x, plan.floor - 2, "ms_captive_ally")
        .setOrigin(0.5, 1)
        .setDisplaySize(54, 82)
        .setDepth(10);

      let cage: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
      if (scene.textures.exists("ms_lock_gate")) {
        cage = scene.add
          .image(plan.x, plan.floor + 2, "ms_lock_gate")
          .setOrigin(0.5, 1)
          .setDisplaySize(86, 92)
          .setDepth(12);
      } else {
        const g = scene.add.graphics().setDepth(12);
        g.lineStyle(5, 0x1e1828).strokeRoundedRect(plan.x - 36, plan.floor - 84, 72, 84, 6);
        for (let bx = plan.x - 22; bx <= plan.x + 22; bx += 14) {
          g.lineStyle(4, 0x94a3b8).lineBetween(bx, plan.floor - 82, bx, plan.floor - 2);
        }
        cage = g;
      }

      const prompt = scene.add
        .text(plan.x, plan.floor - 104, "HELP!", {
          fontFamily: "Gochi Hand, sans-serif",
          fontSize: "18px",
          color: "#fef08a",
          stroke: "#181326",
          strokeThickness: 5
        })
        .setOrigin(0.5)
        .setDepth(18)
        .setVisible(false);

      this.entries.push({
        plan,
        hp: 2,
        rescued: false,
        hitTarget,
        ally,
        cage,
        prompt,
        phase: i * 1.4
      });
    }

    this.hudText = scene.add
      .text(22, 162, "", {
        fontFamily: "Gochi Hand, sans-serif",
        fontSize: "18px",
        color: "#a7f3d0",
        stroke: "#181426",
        strokeThickness: 4
      })
      .setScrollFactor(0)
      .setDepth(85);
    this.refreshHud();
  }

  private refreshHud() {
    if (this.entries.length === 0) {
      this.hudText.setVisible(false);
      return;
    }
    this.hudText.setText(`RESCUES ${this.rescuedCount}/${this.entries.length}`);
    this.hudText.setColor(this.rescuedCount >= this.entries.length ? "#fde047" : "#a7f3d0");
  }

  hasCaptiveInRect(rect: Phaser.Geom.Rectangle): boolean {
    for (const entry of this.entries) {
      if (entry.rescued || !entry.hitTarget.active) continue;
      const body = entry.hitTarget.body as Phaser.Physics.Arcade.StaticBody;
      if (
        Phaser.Geom.Rectangle.Overlaps(
          rect,
          new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height)
        )
      ) {
        return true;
      }
    }
    return false;
  }

  damageById(id: string, damage = 1): boolean {
    const entry = this.entries.find((e) => e.plan.id === id && !e.rescued);
    if (!entry) return false;
    entry.hp = Math.max(0, entry.hp - damage);
    playSfx("swordHit", { volume: 0.55, pitch: 1.32 });

    if (entry.cage instanceof Phaser.GameObjects.Image) {
      entry.cage.setTint(0xfff3b0);
      this.scene.time.delayedCall(90, () => {
        if (entry.cage instanceof Phaser.GameObjects.Image && entry.cage.active) {
          entry.cage.clearTint();
        }
      });
    }

    if (entry.hp <= 0) {
      this.freeCaptive(entry);
    }
    return true;
  }

  private freeCaptive(entry: CaptiveEntry) {
    entry.rescued = true;
    this.rescuedCount += 1;
    entry.hitTarget.destroy();
    entry.cage.destroy();
    entry.prompt.setText("THANK YOU!").setColor("#6ee7b7").setVisible(true);
    this.refreshHud();

    playSfx("powerup", { volume: 0.72, pitch: 1.15 });
    playSfx("explosion", { volume: 0.35, pitch: 1.5 });
    this.host.onGrantScore(300);
    this.host.onPopupCallout(
      entry.plan.x,
      entry.plan.floor - 96,
      `${entry.plan.name} RESCUED! +300`,
      "#6ee7b7"
    );

    // Toss reward slightly toward player so they can grab it cleanly
    const toPlayer = Math.sign(this.host.player.x - entry.plan.x) || -1;
    this.host.onSpawnDrop(entry.plan.x + toPlayer * 36, entry.plan.floor - 30, entry.plan.drop);

    // Celebratory hop + salute sprint offscreen
    const ally = entry.ally;
    const prompt = entry.prompt;
    this.scene.tweens.add({
      targets: ally,
      y: entry.plan.floor - 36,
      duration: 180,
      yoyo: true,
      ease: "quad.out",
      onComplete: () => {
        if (!ally.active) return;
        const exitDir = -toPlayer;
        ally.setFlipX(exitDir < 0);
        this.scene.tweens.add({
          targets: ally,
          x: ally.x + exitDir * 420,
          alpha: 0,
          duration: 850,
          ease: "quad.in",
          onComplete: () => ally.destroy()
        });
      }
    });
    this.scene.tweens.add({
      targets: prompt,
      y: prompt.y - 36,
      alpha: 0,
      delay: 420,
      duration: 380,
      onComplete: () => prompt.destroy()
    });
  }

  update(now: number) {
    const px = this.host.player.x;
    for (const entry of this.entries) {
      if (entry.rescued) continue;
      const near = Math.abs(px - entry.plan.x) < 480;
      entry.prompt.setVisible(near);
      if (near && !this.reducedMotion.matches) {
        entry.prompt.setY(entry.plan.floor - 104 + Math.sin(now * 0.008 + entry.phase) * 4);
        entry.ally.setY(entry.plan.floor - 4 + Math.abs(Math.sin(now * 0.007 + entry.phase)) * -5);
      }
    }
  }

  read() {
    return {
      captivesTotal: this.entries.length,
      captivesRescued: this.rescuedCount
    };
  }

  destroy() {
    for (const entry of this.entries) {
      if (entry.hitTarget.active) entry.hitTarget.destroy();
      if (entry.ally.active) entry.ally.destroy();
      if (entry.cage.active) entry.cage.destroy();
      if (entry.prompt.active) entry.prompt.destroy();
    }
    this.entries = [];
    this.hudText.destroy();
  }
}
