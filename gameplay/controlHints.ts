import Phaser from "phaser";
import { getLastInputDevice } from "./controlPreferences";

interface HintDef {
  id: "fire" | "grenade" | "special";
  x: number;
  y: number;
  kbText: string;
  padText: string;
}

interface HintNode {
  def: HintDef;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  dismissed: boolean;
  lastPad: boolean;
}

const LEVEL_ONE_HINTS: HintDef[] = [
  {
    id: "fire",
    x: 520,
    y: 248,
    kbText: "SPACE / C: FIRE  ·  HOLD: CHARGE",
    padText: "X / RT: FIRE  ·  HOLD: CHARGE"
  },
  {
    id: "grenade",
    x: 1850,
    y: 244,
    kbText: "G / E: TOSS INK GRENADE",
    padText: "B / RB: TOSS INK GRENADE"
  },
  {
    id: "special",
    x: 2860,
    y: 244,
    kbText: "X: SIGNATURE SPECIAL",
    padText: "Y / LB: SIGNATURE SPECIAL"
  }
];

/**
 * Diegetic Level 1 in-world control prompts that adapt to keyboard/gamepad
 * and smoothly fade away once the player performs each action.
 */
export class LevelOneControlHints {
  private nodes: HintNode[] = [];
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private scene: Phaser.Scene, level: number) {
    if (level !== 1) return;
    const isPad = getLastInputDevice() === "gamepad";
    for (const def of LEVEL_ONE_HINTS) {
      const container = scene.add.container(def.x, def.y).setDepth(19).setAlpha(0);
      const bg = scene.add.graphics();
      const label = scene.add
        .text(0, 0, isPad ? def.padText : def.kbText, {
          fontFamily: "Gochi Hand, sans-serif",
          fontSize: "19px",
          color: "#fff8dc",
          stroke: "#181326",
          strokeThickness: 4
        })
        .setOrigin(0.5);
      container.add([bg, label]);
      const node: HintNode = { def, container, bg, label, dismissed: false, lastPad: isPad };
      this.redrawPill(node);
      this.nodes.push(node);
    }
  }

  private redrawPill(node: HintNode) {
    const w = Math.max(180, node.label.width + 28);
    const h = 38;
    node.bg.clear();
    node.bg
      .fillStyle(0x161224, 0.82)
      .fillRoundedRect(-w / 2, -h / 2, w, h, 14)
      .lineStyle(2.5, 0xffd166, 0.92)
      .strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  }

  private dismiss(node: HintNode) {
    if (node.dismissed) return;
    node.dismissed = true;
    this.scene.tweens.add({
      targets: node.container,
      alpha: 0,
      y: node.container.y - 18,
      duration: 280,
      ease: "quad.out",
      onComplete: () => node.container.destroy()
    });
  }

  update(
    playerX: number,
    now: number,
    learned: { fire: boolean; grenade: boolean; special: boolean }
  ) {
    if (this.nodes.length === 0) return;
    const isPad = getLastInputDevice() === "gamepad";
    for (const node of this.nodes) {
      if (node.dismissed || !node.container.active) continue;
      if (
        (node.def.id === "fire" && learned.fire) ||
        (node.def.id === "grenade" && learned.grenade) ||
        (node.def.id === "special" && learned.special) ||
        playerX > node.def.x + 620
      ) {
        this.dismiss(node);
        continue;
      }

      if (node.lastPad !== isPad) {
        node.lastPad = isPad;
        node.label.setText(isPad ? node.def.padText : node.def.kbText);
        this.redrawPill(node);
      }

      const dist = Math.abs(playerX - node.def.x);
      const targetAlpha = dist < 440 ? 0.96 : dist < 620 ? 0.45 : 0;
      node.container.alpha = Phaser.Math.Linear(node.container.alpha, targetAlpha, 0.14);
      if (!this.reducedMotion.matches) {
        node.container.y = node.def.y + Math.sin(now * 0.004 + node.def.x * 0.01) * 4;
      }
    }
  }

  destroy() {
    for (const node of this.nodes) {
      if (node.container.active) node.container.destroy();
    }
    this.nodes = [];
  }
}
