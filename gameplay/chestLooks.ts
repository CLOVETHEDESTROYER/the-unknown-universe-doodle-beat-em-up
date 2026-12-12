import Phaser from "phaser";
import type { GroundChestStyle } from "./chestDiscoveries";
export function loadChestLooks(load: Phaser.Loader.LoaderPlugin, styles: GroundChestStyle[]) {
  if (styles.length)
    load.spritesheet("chest_accessories", "/workshop/bonuses-v1/accessories.webp", {
      frameWidth: 256,
      frameHeight: 256
    });
}
interface LookInput {
  delta: number;
  x: number;
  feet: number;
  height: number;
  facing: number;
  visible: boolean;
  celebrating: boolean;
  airPose: boolean;
  elves?: { x: number; y: number; visible: boolean; texture: string }[];
  buddy?: { x: number; y: number; visible: boolean };
}
export class ChestLooks {
  private cape: Phaser.GameObjects.Sprite | null = null;
  private elves: Phaser.GameObjects.Sprite[] = [];
  private badge: Phaser.GameObjects.Sprite | null = null;
  private crown: Phaser.GameObjects.Sprite | null = null;
  private stars: {
    sprite: Phaser.GameObjects.Sprite;
    x: number;
    y: number;
    vx: number;
    vy: number;
    age: number;
  }[] = [];
  private clock = 0;
  private wasCelebrating = false;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  constructor(
    private scene: Phaser.Scene,
    private styles: GroundChestStyle[]
  ) {
    if (!scene.textures.exists("chest_accessories")) return;
    this.cape = scene.add.sprite(0, 0, "chest_accessories", 0).setDepth(19).setVisible(false);
    this.elves = [0, 1].map(() =>
      scene.add.sprite(0, 0, "chest_accessories", 0).setDepth(20.5).setVisible(false)
    );
    this.badge = scene.add
      .sprite(0, 0, "chest_accessories", 4)
      .setDepth(28)
      .setDisplaySize(20, 20)
      .setVisible(false);
    this.crown = scene.add
      .sprite(0, 0, "chest_accessories", 4)
      .setDepth(28.5)
      .setDisplaySize(26, 26)
      .setTint(0xffe066)
      .setVisible(false);
  }
  private pose(
    sprite: Phaser.GameObjects.Sprite,
    x: number,
    feet: number,
    height: number,
    facing: number
  ) {
    sprite
      .setFrame(this.reduced.matches ? 0 : Math.floor(this.clock / 140) % 4)
      .setFlipX(facing < 0)
      .setOrigin(facing < 0 ? 0.09 : 0.91, 0.125)
      .setDisplaySize(height * 0.95, height * 0.95)
      .setPosition(x - facing * 8, feet - height * 0.73)
      .setVisible(true);
  }
  update(s: LookInput) {
    if (!this.cape) return;
    this.clock += Math.max(0, s.delta);
    this.cape.setVisible(false);
    const hasFestiveCape = this.styles.includes("festive-cape");
    const hasHeroCape = this.styles.includes("hero-costume") || hasFestiveCape;
    if (hasHeroCape && s.visible && !s.airPose) {
      if (hasFestiveCape) this.cape.setTint(0xff5252);
      else this.cape.clearTint();
      this.pose(this.cape, s.x, s.feet, s.height, s.facing);
    }
    this.crown!.setVisible(Boolean(this.styles.includes("reindeer-crown") && s.visible));
    if (this.styles.includes("reindeer-crown") && s.visible) {
      const bob = this.reduced.matches ? 0 : Math.sin(this.clock / 180) * 3;
      this.crown!
        .setPosition(s.x, s.feet - s.height - 10 + bob)
        .setFrame(4 + (this.reduced.matches ? 0 : Math.floor(this.clock / 150) % 4));
    }
    this.elves.forEach((sprite, i) => {
      sprite.setVisible(false);
      const elf = s.elves?.[i];
      if (this.styles.includes("elf-outfits") && elf?.visible)
        this.pose(
          sprite,
          elf.x,
          elf.y + (elf.texture.endsWith("_jump") ? 66.7 : 0),
          133.4,
          s.facing
        );
    });
    const buddy = s.buddy;
    this.badge!.setVisible(Boolean(this.styles.includes("buddy-accessory") && buddy?.visible));
    if (buddy)
      this.badge!.setPosition(buddy.x, buddy.y + 10).setFrame(
        4 + (this.reduced.matches ? 0 : Math.floor(this.clock / 160) % 4)
      );
    const wantsCelebration =
      this.styles.includes("victory-pose") || this.styles.includes("snowfall-celebration");
    if (s.celebrating && !this.wasCelebrating && wantsCelebration) {
      const snowy = this.styles.includes("snowfall-celebration");
      for (let i = 0; i < (snowy ? 22 : 18); i++) {
        const angle = (i * Math.PI * 2) / (snowy ? 22 : 18),
          x = s.x + Math.cos(angle) * (snowy ? 44 : 32),
          y = s.feet - s.height * 0.65 + Math.sin(angle) * 32;
        const spr = this.scene.add
          .sprite(x, y, "chest_accessories", 4)
          .setDisplaySize(16, 16)
          .setDepth(29);
        if (snowy && i % 2 === 0) spr.setTint(0xbef8ff);
        this.stars.push({
          sprite: spr,
          x,
          y,
          vx: Math.cos(angle) * (snowy ? 75 : 100),
          vy: Math.sin(angle) * (snowy ? 70 : 100) - (snowy ? 95 : 70),
          age: 0
        });
      }
    }
    this.wasCelebrating = s.celebrating;
    this.stars = this.stars.filter((p) => {
      p.age += s.delta;
      if (p.age >= 1400) {
        p.sprite.destroy();
        return false;
      }
      if (!this.reduced.matches) {
        p.x += (p.vx * s.delta) / 1000;
        p.y += (p.vy * s.delta) / 1000;
        p.vy += s.delta * 0.1;
      }
      p.sprite
        .setPosition(p.x, p.y)
        .setAlpha(Math.min(1, (1400 - p.age) / 400))
        .setFrame(4 + (this.reduced.matches ? 0 : Math.floor(p.age / 120) % 4));
      return true;
    });
  }
  hide() {
    this.cape?.setVisible(false);
    this.elves.forEach((e) => e.setVisible(false));
    this.badge?.setVisible(false);
    this.crown?.setVisible(false);
    for (const p of this.stars) p.sprite.destroy();
    this.stars = [];
  }
  read() {
    return {
      cape: this.cape?.visible ?? false,
      crown: this.crown?.visible ?? false,
      elves: this.elves.map((e) => e.visible),
      badge: this.badge?.visible ?? false,
      stars: this.stars.length
    };
  }
}
