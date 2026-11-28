import Phaser from "phaser";

export type PlatformSupport =
  | "none"
  | "scaffold"
  | "cantilever-left"
  | "cantilever-right"
  | "bunker"
  | "truss"
  | "pillar"
  | "cliff";

export interface ArchPlatformRect {
  x: number;
  y: number;
  w: number;
  h: number;
  support?: PlatformSupport;
  railing?: boolean;
  ladderSide?: "left" | "right";
}

interface ArchPalette {
  ink: number;
  steelDark: number;
  steelMid: number;
  steelLight: number;
  brickDark: number;
  brickMid: number;
  brickHighlight: number;
  woodDark: number;
  woodMid: number;
  windowGlow: number;
  windowDark: number;
  windowGlass: number;
  skylineFar: number;
  skylineFarAlt: number;
  skylineFarRoof: number;
  skylineMid: number;
  skylineMidAlt: number;
  skylineMidRoof: number;
  skylineTrim: number;
  awningAccent: number;
  fgDark: number;
  searchlight: number;
  smoke: number;
}

const ARCH_PALETTES: Record<number, ArchPalette> = {
  1: {
    ink: 0x1d162b,
    steelDark: 0x3b354d,
    steelMid: 0x5c5573,
    steelLight: 0x8e86a8,
    brickDark: 0x4b3544,
    brickMid: 0x6e4b59,
    brickHighlight: 0x9b6f7b,
    woodDark: 0x513424,
    woodMid: 0x7d5137,
    windowGlow: 0xffe082,
    windowDark: 0x261d34,
    windowGlass: 0x7ec8e3,
    skylineFar: 0x63769b,
    skylineFarAlt: 0x746b94,
    skylineFarRoof: 0x455070,
    skylineMid: 0x8f6b76,
    skylineMidAlt: 0x7b7fa1,
    skylineMidRoof: 0x4c3d59,
    skylineTrim: 0xc9b9c8,
    awningAccent: 0xd96b52,
    fgDark: 0x1a1329,
    searchlight: 0xffe8a3,
    smoke: 0xebe6f5
  },
  2: {
    ink: 0x121f26,
    steelDark: 0x273940,
    steelMid: 0x3e565e,
    steelLight: 0x6b8a92,
    brickDark: 0x24333a,
    brickMid: 0x3a4f57,
    brickHighlight: 0x617d85,
    woodDark: 0x3a2e28,
    woodMid: 0x5a463b,
    windowGlow: 0x8be0ff,
    windowDark: 0x142029,
    windowGlass: 0x4b778a,
    skylineFar: 0x344e59,
    skylineFarAlt: 0x3e4c63,
    skylineFarRoof: 0x22343d,
    skylineMid: 0x48626e,
    skylineMidAlt: 0x3c5261,
    skylineMidRoof: 0x263842,
    skylineTrim: 0x83a4b0,
    awningAccent: 0x5d7a9c,
    fgDark: 0x0f1b21,
    searchlight: 0x93c5fd,
    smoke: 0xb2ccd6
  },
  3: {
    ink: 0x231116,
    steelDark: 0x442529,
    steelMid: 0x693a3c,
    steelLight: 0x9a5d58,
    brickDark: 0x4f2321,
    brickMid: 0x783831,
    brickHighlight: 0xa85848,
    woodDark: 0x4c281c,
    woodMid: 0x733f2b,
    windowGlow: 0xffb347,
    windowDark: 0x281214,
    windowGlass: 0xb55d3c,
    skylineFar: 0x5c3234,
    skylineFarAlt: 0x4d2f3b,
    skylineFarRoof: 0x3b1e21,
    skylineMid: 0x7d4239,
    skylineMidAlt: 0x613c3d,
    skylineMidRoof: 0x452424,
    skylineTrim: 0xc28167,
    awningAccent: 0xd96b2b,
    fgDark: 0x1f0d10,
    searchlight: 0xffb366,
    smoke: 0xd4aaa0
  },
  4: {
    ink: 0x19241e,
    steelDark: 0x2d4035,
    steelMid: 0x476151,
    steelLight: 0x76947f,
    brickDark: 0x323b34,
    brickMid: 0x4c584e,
    brickHighlight: 0x788777,
    woodDark: 0x443225,
    woodMid: 0x684d39,
    windowGlow: 0xe2bfff,
    windowDark: 0x1e2524,
    windowGlass: 0x6f8f7b,
    skylineFar: 0x485950,
    skylineFarAlt: 0x524c63,
    skylineFarRoof: 0x2e3b35,
    skylineMid: 0x5b6e60,
    skylineMidAlt: 0x5a586b,
    skylineMidRoof: 0x37473c,
    skylineTrim: 0x98b09b,
    awningAccent: 0x8e6ba8,
    fgDark: 0x131c18,
    searchlight: 0xe9d5ff,
    smoke: 0xc4d9c5
  },
  6: {
    ink: 0x141029,
    steelDark: 0x2c244f,
    steelMid: 0x473b78,
    steelLight: 0x7667b0,
    brickDark: 0x271e46,
    brickMid: 0x3f316b,
    brickHighlight: 0x68559e,
    woodDark: 0x332445,
    woodMid: 0x4e3969,
    windowGlow: 0xd49eff,
    windowDark: 0x17112e,
    windowGlass: 0x6e59a8,
    skylineFar: 0x392e66,
    skylineFarAlt: 0x473373,
    skylineFarRoof: 0x241c45,
    skylineMid: 0x4c3d82,
    skylineMidAlt: 0x3e356e,
    skylineMidRoof: 0x2a204d,
    skylineTrim: 0x9382cc,
    awningAccent: 0xa855f7,
    fgDark: 0x110c24,
    searchlight: 0xd8b4fe,
    smoke: 0xb7aae0
  }
};

function paletteFor(level: number): ArchPalette {
  return ARCH_PALETTES[level] ?? ARCH_PALETTES[1];
}

function hash01(seed: number): number {
  return ((Math.imul(seed ^ (seed >>> 13), 1597334677) >>> 0) % 997) / 997;
}

/** Find the supporting ground/structure top beneath a given x coordinate. */
function findFloorBelow(x: number, y: number, platforms: ArchPlatformRect[]): number {
  let best = 600;
  for (const p of platforms) {
    if (p.y > y + 8 && x >= p.x - 10 && x <= p.x + p.w + 10) {
      if (p.y < best) best = p.y;
    }
  }
  return best;
}

/**
 * Automatically chooses grounded architectural supports for any raised platform
 * that didn't explicitly declare one, eliminating floating bricks across all levels.
 */
export function resolvePlatformSupport(
  rect: ArchPlatformRect,
  allPlatforms: ArchPlatformRect[]
): PlatformSupport {
  if (rect.support) return rect.support;
  // Ground blocks and thick blocks get cliff/retaining wall framing
  if (rect.h > 72) return "cliff";
  // Low step-blocks resting directly on ground already connect to the floor
  const floorMid = findFloorBelow(rect.x + rect.w / 2, rect.y + rect.h - 4, allPlatforms);
  if (floorMid - (rect.y + rect.h) <= 10) return "none";

  // Check if adjacent to a taller wall/block on left or right -> cantilevered jutting platform!
  const leftAnchor = allPlatforms.some(
    (p) =>
      p !== rect &&
      p.h >= 54 &&
      Math.abs(p.x + p.w - rect.x) <= 28 &&
      p.y <= rect.y + 40 &&
      p.y + p.h >= rect.y + rect.h
  );
  if (leftAnchor) return "cantilever-left";

  const rightAnchor = allPlatforms.some(
    (p) =>
      p !== rect &&
      p.h >= 54 &&
      Math.abs(p.x - (rect.x + rect.w)) <= 28 &&
      p.y <= rect.y + 40 &&
      p.y + p.h >= rect.y + rect.h
  );
  if (rightAnchor) return "cantilever-right";

  // Over a chasm -> steel truss catwalk anchored at the banks
  const hasGroundLeft = findFloorBelow(rect.x + 12, rect.y + rect.h, allPlatforms) < 570;
  const hasGroundRight = findFloorBelow(rect.x + rect.w - 12, rect.y + rect.h, allPlatforms) < 570;
  if (!hasGroundLeft || !hasGroundRight) return "truss";

  // Wide elevated decks become either steel truss catwalks or timber/steel scaffolds
  if (rect.w >= 260) return "truss";
  return hash01(rect.x * 7 + rect.y * 13) > 0.45 ? "scaffold" : "pillar";
}

function drawRailing(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, p: ArchPalette) {
  const railTop = y - 22;
  g.lineStyle(3, p.ink, 0.9);
  g.lineBetween(x + 6, railTop, x + w - 6, railTop);
  g.lineStyle(2, p.steelLight, 0.85);
  g.lineBetween(x + 6, railTop + 1, x + w - 6, railTop + 1);
  g.lineStyle(2, p.steelMid, 0.78);
  g.lineBetween(x + 6, y - 11, x + w - 6, y - 11);

  const posts = Math.max(2, Math.floor(w / 46));
  for (let i = 0; i <= posts; i++) {
    const px = x + 8 + ((w - 16) * i) / posts;
    g.lineStyle(3, p.ink, 0.92).lineBetween(px, railTop - 2, px, y);
    g.lineStyle(1.5, p.steelLight, 0.8).lineBetween(px - 1, railTop, px - 1, y - 2);
  }
}

function drawLadder(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  bottomY: number,
  p: ArchPalette
) {
  const w = 22;
  g.lineStyle(4, p.ink, 0.92);
  g.lineBetween(x, topY, x, bottomY);
  g.lineBetween(x + w, topY, x + w, bottomY);
  g.lineStyle(2, p.woodMid, 0.95);
  g.lineBetween(x, topY, x, bottomY);
  g.lineBetween(x + w, topY, x + w, bottomY);
  for (let ry = topY + 14; ry < bottomY - 8; ry += 20) {
    g.lineStyle(4, p.ink, 0.9).lineBetween(x - 1, ry, x + w + 1, ry);
    g.lineStyle(2, p.steelLight, 0.9).lineBetween(x, ry - 1, x + w, ry - 1);
  }
}

/**
 * Draws hand-inked architectural supports (jutting cantilevers, bunker facades,
 * steel truss catwalks, scaffold towers, stone piers, railings, and ladders)
 * behind platforms so every ledge is physically grounded in the world.
 */
function resolveArchTexture(scene: Phaser.Scene, baseKey: string, level: number): string | null {
  const themed = `${baseKey}_l${level}`;
  if (scene.textures.exists(themed)) return themed;
  if (scene.textures.exists(baseKey)) return baseKey;
  return null;
}

export function drawPlatformArchitecture(
  scene: Phaser.Scene,
  backGfx: Phaser.GameObjects.Graphics,
  railGfx: Phaser.GameObjects.Graphics,
  rect: ArchPlatformRect,
  allPlatforms: ArchPlatformRect[],
  level: number
) {
  const p = paletteFor(level);
  const support = resolvePlatformSupport(rect, allPlatforms);
  if (support === "none") return;

  const { x, y, w, h } = rect;
  const bottom = y + h;
  const themeTint = level === 2 ? 0xbdd4dc : level === 3 ? 0xf5c4b0 : level === 4 ? 0xc8dac8 : level === 6 ? 0xc4b5e8 : 0xffffff;
  const bunkerKey = resolveArchTexture(scene, "ms_bunker_facade", level);
  const sandbagsKey = resolveArchTexture(scene, "ms_sandbags", level);
  const cantiKey = resolveArchTexture(scene, "ms_cantilever_bracket", level);
  const trussKey = resolveArchTexture(scene, "ms_truss_girder", level);
  const trestleKey = resolveArchTexture(scene, "ms_trestle_plank", level);

  if (support === "cliff") {
    // Subtle dark grounding bevel along bottom of ground slabs
    backGfx.fillStyle(p.ink, 0.2).fillRect(x, y + h - 16, w, 16);
    return;
  }

  const leftFloor = findFloorBelow(x + 16, bottom, allPlatforms);
  const rightFloor = findFloorBelow(x + w - 16, bottom, allPlatforms);
  const floorY = Math.min(Math.max(leftFloor, rightFloor), 580);

  // Subtle underside cast shadow beneath raised decks
  backGfx.fillStyle(0x090710, 0.24).fillRect(x + 4, bottom, w - 8, 9);

  if (support === "bunker") {
    const facadeH = Math.max(40, floorY - bottom);
    const fx = x + 6;
    const fw = Math.max(60, w - 12);

    if (bunkerKey) {
      scene.add
        .image(fx + fw / 2, floorY, bunkerKey)
        .setOrigin(0.5, 1)
        .setDisplaySize(fw, facadeH + 10)
        .setTint(bunkerKey === "ms_bunker_facade" ? themeTint : 0xffffff)
        .setDepth(0);
    } else {
      backGfx.fillStyle(p.brickDark, 0.94).fillRect(fx, bottom - 2, fw, facadeH + 4);
      backGfx.lineStyle(4, p.ink, 0.96).strokeRect(fx, bottom - 2, fw, facadeH + 4);
    }

    // Hand-drawn burlap sandbag parapet along rooftop edge
    if (rect.railing !== false) {
      if (sandbagsKey) {
        const bagW = 86;
        const count = Math.max(1, Math.floor((w - 12) / (bagW - 10)));
        const step = (w - 16) / count;
        for (let i = 0; i < count; i++) {
          scene.add
            .image(x + 8 + step * (i + 0.5), y + 4, sandbagsKey)
            .setOrigin(0.5, 1)
            .setDisplaySize(Math.min(bagW, step + 10), 28)
            .setTint(sandbagsKey === "ms_sandbags" ? themeTint : 0xffffff)
            .setDepth(0.6);
        }
      } else {
        for (let sx = x + 12; sx < x + w - 26; sx += 26) {
          railGfx.fillStyle(0xb99d73, 0.92).fillRoundedRect(sx, y - 13, 24, 13, 6);
          railGfx.lineStyle(2.5, p.ink, 0.9).strokeRoundedRect(sx, y - 13, 24, 13, 6);
        }
      }
    }
    if (rect.ladderSide) {
      const lx = rect.ladderSide === "left" ? fx + 10 : fx + fw - 32;
      drawLadder(backGfx, lx, y + 2, floorY, p);
    }
    return;
  }

  if (support === "cantilever-left" || support === "cantilever-right") {
    const anchorLeft = support === "cantilever-left";
    const bracketW = Math.min(w, 168);
    const wallFloor = findFloorBelow(anchorLeft ? x + 4 : x + w - 4, bottom, allPlatforms);
    const bracketH = Math.min(138, Math.max(66, wallFloor - bottom));

    if (cantiKey) {
      const bx = anchorLeft ? x - 6 : x + w + 6;
      scene.add
        .image(bx, bottom - 6, cantiKey)
        .setOrigin(anchorLeft ? 0 : 1, 0)
        .setFlipX(!anchorLeft)
        .setDisplaySize(bracketW, bracketH)
        .setTint(cantiKey === "ms_cantilever_bracket" ? themeTint : 0xffffff)
        .setDepth(0);
      // Extend an extra steel support column down if the cantilever sits high above the ground
      if (wallFloor - (bottom + bracketH) > 12) {
        const colX = anchorLeft ? x - 8 : x + w - 12;
        backGfx.fillStyle(p.steelDark, 0.95).fillRect(colX, bottom + bracketH - 10, 18, wallFloor - (bottom + bracketH) + 12);
        backGfx.lineStyle(3, p.ink, 0.95).strokeRect(colX, bottom + bracketH - 10, 18, wallFloor - (bottom + bracketH) + 12);
      }
      // If deck is wider than the cantilever bracket, run a hand-drawn steel truss beam along the rest
      if (w > bracketW + 24 && trussKey) {
        const remW = w - bracketW + 10;
        const rx = anchorLeft ? x + bracketW - 10 : x;
        scene.add
          .image(rx + remW / 2, bottom - 2, trussKey)
          .setOrigin(0.5, 0)
          .setDisplaySize(remW, 34)
          .setTint(trussKey === "ms_truss_girder" ? themeTint : 0xffffff)
          .setDepth(0);
      }
    } else {
      const wallX = anchorLeft ? x - 18 : x + w - 10;
      backGfx.fillStyle(p.brickDark, 0.95).fillRect(wallX, y - 34, 28, Math.max(40, wallFloor - (y - 34)));
      backGfx.lineStyle(3.5, p.ink, 0.95).strokeRect(wallX, y - 34, 28, Math.max(40, wallFloor - (y - 34)));
    }

    if (rect.railing !== false) drawRailing(railGfx, x, y, w, p);
    if (rect.ladderSide) {
      const lx = rect.ladderSide === "left" ? x + 10 : x + w - 32;
      drawLadder(backGfx, lx, y + 2, findFloorBelow(lx + 11, bottom, allPlatforms), p);
    }
    return;
  }

  if (support === "truss") {
    const trussH = 42;
    if (trussKey) {
      const segs = Math.max(1, Math.round(w / 145));
      const segW = w / segs;
      for (let i = 0; i < segs; i++) {
        scene.add
          .image(x + segW * (i + 0.5), bottom - 4, trussKey)
          .setOrigin(0.5, 0)
          .setDisplaySize(segW + 4, trussH)
          .setTint(trussKey === "ms_truss_girder" ? themeTint : 0xffffff)
          .setDepth(0);
      }
    } else {
      backGfx.fillStyle(p.steelDark, 0.94).fillRect(x + 2, bottom - 2, w - 4, 28);
      backGfx.lineStyle(3, p.ink, 0.95).strokeRect(x + 2, bottom - 2, w - 4, 28);
    }

    // Anchored steel legs or cantilever brackets at the ends descending to floor
    const legs = w >= 290 ? [x + 14, x + w / 2 - 7, x + w - 28] : [x + 14, x + w - 28];
    for (const lx of legs) {
      const legFloor = findFloorBelow(lx + 7, bottom + trussH - 6, allPlatforms);
      const legH = Math.max(24, Math.min(legFloor, 600) - (bottom + trussH - 8));
      if (trestleKey && legH > 40) {
        scene.add
          .image(lx + 7, bottom + trussH - 12, trestleKey)
          .setOrigin(0.5, 0)
          .setDisplaySize(44, legH + 14)
          .setTint(trestleKey === "ms_trestle_plank" ? (level === 1 ? 0xc2c8dc : themeTint) : 0xffffff)
          .setDepth(-0.2);
      } else {
        backGfx.fillStyle(p.steelDark, 0.92).fillRect(lx, bottom + trussH - 6, 14, legH);
        backGfx.lineStyle(2.5, p.ink, 0.95).strokeRect(lx, bottom + trussH - 6, 14, legH);
      }
    }

    if (rect.railing !== false) drawRailing(railGfx, x, y, w, p);
    if (rect.ladderSide) {
      const lx = rect.ladderSide === "left" ? x + 28 : x + w - 50;
      drawLadder(backGfx, lx, y + 2, findFloorBelow(lx + 11, bottom, allPlatforms), p);
    }
    return;
  }

  if (support === "scaffold") {
    const legFloor = Math.min(
      findFloorBelow(x + 18, bottom, allPlatforms),
      findFloorBelow(x + w - 18, bottom, allPlatforms),
      590
    );
    const legH = Math.max(36, legFloor - bottom);
    if (trestleKey) {
      const bays = Math.max(1, Math.round(w / 95));
      const bayW = (w - 8) / bays;
      for (let i = 0; i < bays; i++) {
        scene.add
          .image(x + 4 + bayW * (i + 0.5), bottom - 8, trestleKey)
          .setOrigin(0.5, 0)
          .setDisplaySize(bayW, legH + 10)
          .setTint(trestleKey === "ms_trestle_plank" ? themeTint : 0xffffff)
          .setDepth(0);
      }
    } else {
      backGfx.fillStyle(p.woodDark, 0.95).fillRect(x + 4, bottom - 2, w - 8, 12);
    }
    if (rect.railing) drawRailing(railGfx, x, y, w, p);
    if (rect.ladderSide) {
      const lx = rect.ladderSide === "left" ? x + 16 : x + w - 38;
      drawLadder(backGfx, lx, y + 2, legFloor, p);
    }
    return;
  }

  // Default "pillar": hand-drawn truss underside + wooden/stone trestle piers
  if (trussKey) {
    scene.add
      .image(x + w / 2, bottom - 3, trussKey)
      .setOrigin(0.5, 0)
      .setDisplaySize(w - 6, 30)
      .setTint(trussKey === "ms_truss_girder" ? themeTint : 0xffffff)
      .setDepth(0);
  }
  const piers = w >= 200 ? [x + 32, x + w - 32] : [x + w / 2];
  for (const px of piers) {
    const pFloor = findFloorBelow(px, bottom + 20, allPlatforms);
    const pH = Math.max(24, Math.min(pFloor, 595) - (bottom + 18));
    if (trestleKey) {
      scene.add
        .image(px, bottom + 14, trestleKey)
        .setOrigin(0.5, 0)
        .setDisplaySize(52, pH + 8)
        .setTint(trestleKey === "ms_trestle_plank" ? (level === 1 ? 0xcfd4e3 : themeTint) : 0xffffff)
        .setDepth(-0.2);
    } else {
      backGfx.fillStyle(p.brickDark, 0.94).fillRect(px - 12, bottom - 2, 24, pH + 22);
      backGfx.lineStyle(3, p.ink, 0.95).strokeRect(px - 12, bottom - 2, 24, pH + 22);
    }
  }
  if (rect.railing) drawRailing(railGfx, x, y, w, p);
}

interface SearchlightNode {
  x: number;
  y: number;
  baseAngle: number;
  sweep: number;
  speed: number;
  phase: number;
  length: number;
}

interface ChimneyNode {
  x: number;
  y: number;
  phase: number;
}

/**
 * 3-layer living parallax backdrop (far silhouette skyline with animated
 * searchlights & chimney smoke, near-midground street architecture, and
 * occasional foreground framing girders) so stages feel deeply dimensional.
 */
export class LivingParallaxBackdrop {
  private farGfx: Phaser.GameObjects.Graphics;
  private farAnimGfx: Phaser.GameObjects.Graphics;
  private midGfx: Phaser.GameObjects.Graphics;
  private fgGfx: Phaser.GameObjects.Graphics;
  private searchlights: SearchlightNode[] = [];
  private chimneys: ChimneyNode[] = [];
  private palette: ArchPalette;
  private reducedMotion: MediaQueryList;

  constructor(private scene: Phaser.Scene, level: number, worldWidth: number) {
    this.palette = paletteFor(level);
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.farGfx = scene.add.graphics().setScrollFactor(0.34, 0).setDepth(-19);
    this.farAnimGfx = scene.add.graphics().setScrollFactor(0.34, 0).setDepth(-18);
    this.midGfx = scene.add.graphics().setScrollFactor(0.62, 0).setDepth(-9);
    this.fgGfx = scene.add.graphics().setScrollFactor(1.18, 0).setDepth(38);

    const farSpan = Math.ceil(worldWidth * 0.34) + 1600;
    const midSpan = Math.ceil(worldWidth * 0.62) + 1700;

    this.buildFarSkyline(farSpan, level);
    this.buildNearMidground(midSpan, level);
    this.buildForegroundFrames();
  }

  private buildFarSkyline(span: number, level: number) {
    const g = this.farGfx;
    const p = this.palette;
    const baseY = 560;
    let x = -100;
    let idx = 0;

    while (x < span) {
      const r = hash01(idx * 37 + level * 101);
      const r2 = hash01(idx * 89 + level * 17);
      const kind = idx % 5;
      const w = 112 + Math.floor(r * 92);
      const h = 115 + Math.floor(r2 * 105);
      const topY = baseY - h;
      const bodyColor = idx % 2 === 0 ? p.skylineFar : p.skylineFarAlt;

      // Solid atmospheric building silhouette with crisp hand-inked outline & sunlit bevel
      g.fillStyle(bodyColor, 0.86).fillRect(x, topY, w, h + 40);
      // Subtle vertical shadow side to give 3D volume
      g.fillStyle(p.skylineFarRoof, 0.35).fillRect(x + w - 16, topY, 16, h + 40);
      // Roof cornice ledge
      g.fillStyle(p.skylineFarRoof, 0.92).fillRect(x - 4, topY - 8, w + 8, 10);
      g.lineStyle(2.5, p.ink, 0.72).strokeRect(x, topY, w, h + 40);
      g.lineStyle(2, p.ink, 0.75).strokeRect(x - 4, topY - 8, w + 8, 10);

      if (kind === 0) {
        // Peaked watchtower / spire roof with sweeping searchlight
        const peakH = level === 2 || level === 6 ? 56 : 38;
        g.fillStyle(p.skylineFarRoof, 0.92).fillTriangle(x - 8, topY - 6, x + w / 2, topY - peakH, x + w + 8, topY - 6);
        g.lineStyle(2.5, p.ink, 0.78).strokeTriangle(x - 8, topY - 6, x + w / 2, topY - peakH, x + w + 8, topY - 6);
        this.searchlights.push({
          x: x + w / 2,
          y: topY - peakH + 14,
          baseAngle: -Math.PI * 0.5 + (r - 0.5) * 0.4,
          sweep: 0.45 + r * 0.25,
          speed: 0.0007 + r * 0.0005,
          phase: idx * 1.7,
          length: 290 + r * 110
        });
      } else if (kind === 1) {
        // Rooftop water tower on stilts (L1/L3) or gabled attic dormer (L2/L4/L6)
        const tx = x + w * 0.5;
        if (level === 1 || level === 3) {
          g.lineStyle(3, p.ink, 0.72);
          g.lineBetween(tx - 16, topY - 6, tx - 10, topY - 30);
          g.lineBetween(tx + 16, topY - 6, tx + 10, topY - 30);
          g.lineBetween(tx - 12, topY - 18, tx + 12, topY - 18);
          g.fillStyle(p.woodMid, 0.9).fillRect(tx - 20, topY - 62, 40, 34);
          g.lineStyle(2, p.ink, 0.75).strokeRect(tx - 20, topY - 62, 40, 34);
          g.fillStyle(p.skylineFarRoof, 0.94).fillTriangle(tx - 24, topY - 62, tx, topY - 78, tx + 24, topY - 62);
          g.lineStyle(2, p.ink, 0.75).strokeTriangle(tx - 24, topY - 62, tx, topY - 78, tx + 24, topY - 62);
        } else {
          g.fillStyle(p.skylineFarRoof, 0.9).fillRect(tx - 14, topY - 46, 28, 40);
          g.fillStyle(p.skylineFarRoof, 0.92).fillTriangle(tx - 18, topY - 46, tx, topY - 76, tx + 18, topY - 46);
          g.lineStyle(2, p.ink, 0.76).strokeTriangle(tx - 18, topY - 46, tx, topY - 76, tx + 18, topY - 46);
        }
      } else if (kind === 2) {
        // Industrial brick/iron smokestack with rising animated smoke puffs
        const cx = x + w * 0.72;
        const ch = 58 + r * 36;
        g.fillStyle(p.skylineFarRoof, 0.92).fillRect(cx - 11, topY - ch, 22, ch + 4);
        g.fillStyle(p.skylineTrim, 0.8).fillRect(cx - 14, topY - ch, 28, 7);
        g.lineStyle(2.5, p.ink, 0.78).strokeRect(cx - 11, topY - ch, 22, ch + 4);
        this.chimneys.push({ x: cx, y: topY - ch - 4, phase: idx * 2.1 });
      } else if (kind === 3) {
        // Stepped clock-tower / radio mast rooftop penthouse
        const pw = Math.floor(w * 0.56);
        const px = x + Math.floor((w - pw) / 2);
        g.fillStyle(bodyColor, 0.88).fillRect(px, topY - 34, pw, 28);
        g.lineStyle(2, p.ink, 0.72).strokeRect(px, topY - 34, pw, 28);
        g.lineStyle(2.5, p.ink, 0.72).lineBetween(x + w / 2, topY - 34, x + w / 2, topY - 70);
        g.lineStyle(2, p.ink, 0.65).lineBetween(x + w / 2 - 14, topY - 56, x + w / 2 + 14, topY - 56);
      } else {
        // Distant industrial steel crane boom
        const bx = x + w * 0.36;
        g.lineStyle(3.5, p.skylineFarRoof, 0.88).lineBetween(bx, topY - 4, bx, topY - 68);
        g.lineStyle(3.5, p.skylineFarRoof, 0.88).lineBetween(bx - 36, topY - 58, bx + 84, topY - 74);
        g.lineStyle(1.8, p.ink, 0.68).lineBetween(bx, topY - 68, bx + 78, topY - 72);
      }

      // Crisp framed window rows with alternating lit & sky-tinted panes
      for (let wy = topY + 18; wy < baseY - 44; wy += 28) {
        for (let wx = x + 16; wx < x + w - 26; wx += 26) {
          const wr = hash01(wx * 3 + wy * 7 + level);
          const lit = wr > 0.56;
          g.fillStyle(lit ? p.windowGlow : p.windowDark, lit ? 0.78 : 0.65).fillRect(wx, wy, 12, 16);
          g.lineStyle(1.5, p.ink, 0.65).strokeRect(wx, wy, 12, 16);
        }
      }

      x += w + 30 + Math.floor(r * 58);
      idx += 1;
    }
  }

  private buildNearMidground(span: number, level: number) {
    const g = this.midGfx;
    const p = this.palette;
    const groundY = 565;
    let x = -40;
    let idx = 0;

    while (x < span) {
      const r = hash01(idx * 59 + level * 71);
      const r2 = hash01(idx * 97 + level * 29);
      const variant = idx % 4;

      if (variant === 0) {
        // Solid hand-inked multi-story brick/stone building with cornice, pitched roof, & framed windows
        const w = 195 + Math.floor(r * 65);
        const h = 175 + Math.floor(r2 * 65);
        const topY = groundY - h;
        const wallColor = idx % 8 === 0 ? p.skylineMid : p.skylineMidAlt;

        g.fillStyle(wallColor, 0.94).fillRect(x, topY, w, h + 40);
        // Right-edge shaded side column for crisp architectural depth
        g.fillStyle(p.skylineMidRoof, 0.34).fillRect(x + w - 22, topY, 22, h + 40);
        // Subtle horizontal masonry band & hand-inked brick/stone clusters
        g.fillStyle(p.skylineTrim, 0.82).fillRect(x, topY + Math.floor(h * 0.45), w, 7);
        g.lineStyle(1.5, p.ink, 0.34);
        for (let by = topY + 24; by < groundY - 36; by += 26) {
          g.lineBetween(x + 6, by, x + 32, by);
          g.lineBetween(x + 18, by, x + 18, by + 11);
          g.lineBetween(x + w - 46, by + 11, x + w - 16, by + 11);
          g.lineBetween(x + w - 31, by + 11, x + w - 31, by + 22);
        }
        // Heavy roof parapet & biome-authentic roofline
        if (level === 4) {
          // Ruined mossy battlements & crumbling stone teeth
          g.fillStyle(p.skylineMidRoof, 0.96).fillRect(x - 4, topY - 10, w + 8, 12);
          for (let mx = x + 6; mx < x + w - 28; mx += 38) {
            if (hash01(mx + idx * 17) > 0.22) {
              const mh = 14 + Math.floor(hash01(mx * 3) * 10);
              g.fillStyle(p.skylineMid, 0.96).fillRect(mx, topY - 10 - mh, 24, mh);
              g.lineStyle(2, p.ink, 0.86).strokeRect(mx, topY - 10 - mh, 24, mh);
            }
          }
          // Hanging mossy ivy vines draping over the stone parapet
          g.lineStyle(3, 0x3b6e4c, 0.88);
          for (let vx = x + 16; vx < x + w - 18; vx += 44) {
            const vlen = 26 + hash01(vx * 11) * 44;
            g.lineBetween(vx, topY - 6, vx - 4, topY + vlen * 0.5);
            g.lineBetween(vx - 4, topY + vlen * 0.5, vx + 3, topY + vlen);
            g.fillStyle(0x4f8a5b, 0.9).fillCircle(vx - 4, topY + vlen * 0.48, 4.5).fillCircle(vx + 3, topY + vlen, 4);
          }
        } else {
          g.fillStyle(p.skylineMidRoof, 0.96).fillRect(x - 6, topY - 12, w + 12, 14);
          g.fillStyle(p.skylineTrim, 0.85).fillRect(x - 8, topY - 16, w + 16, 5);
          if (level === 2 || level === 6) {
            // Gothic pointed pediment + spire finial
            g.fillStyle(p.skylineMidRoof, 0.96).fillTriangle(x + 12, topY - 14, x + w / 2, topY - 56, x + w - 12, topY - 14);
            g.lineStyle(2.5, p.ink, 0.88).strokeTriangle(x + 12, topY - 14, x + w / 2, topY - 56, x + w - 12, topY - 14);
            // Spire cross / obelisk needle
            g.lineStyle(3, p.ink, 0.88).lineBetween(x + w / 2, topY - 56, x + w / 2, topY - 78);
            if (level === 2) g.lineBetween(x + w / 2 - 8, topY - 68, x + w / 2 + 8, topY - 68);
          } else if (r > 0.42) {
            // Sloped tile/slate roof with shingle lines & brick chimney
            g.fillStyle(p.skylineMidRoof, 0.96).fillPoints(
              [
                { x: x - 10, y: topY - 12 },
                { x: x + 18, y: topY - 40 },
                { x: x + w - 18, y: topY - 40 },
                { x: x + w + 10, y: topY - 12 }
              ],
              true
            );
            g.lineStyle(1.5, p.skylineTrim, 0.25);
            g.lineBetween(x + 4, topY - 26, x + w - 4, topY - 26);
            g.lineStyle(2.5, p.ink, 0.88).strokePoints(
              [
                { x: x - 10, y: topY - 12 },
                { x: x + 18, y: topY - 40 },
                { x: x + w - 18, y: topY - 40 },
                { x: x + w + 10, y: topY - 12 }
              ],
              true
            );
            g.fillStyle(p.brickMid, 0.95).fillRect(x + w - 54, topY - 62, 22, 26);
            g.lineStyle(2.5, p.ink, 0.86).strokeRect(x + w - 54, topY - 62, 22, 26);
          }
        }
        g.lineStyle(3, p.ink, 0.88).strokeRect(x, topY, w, h + 40);
        g.lineStyle(2.5, p.ink, 0.88).strokeRect(x - 6, topY - 12, w + 12, 14);

        // Detailed framed windows (arched lancets in L2/L4/L6, classic sashed panes in L1/L3)
        const cols = Math.max(2, Math.floor((w - 36) / 52));
        const colStep = (w - 36) / cols;
        const archedWindows = level === 2 || level === 4 || level === 6;
        for (let row = 0; row < 2; row++) {
          const wy = topY + 22 + row * 68;
          if (wy + 38 > groundY - 46) break;
          for (let col = 0; col < cols; col++) {
            const wx = x + 20 + col * colStep + (colStep - 30) * 0.5;
            const lit = hash01(idx * 19 + row * 7 + col * 13 + level) > 0.45;
            const paneColor = lit ? p.windowGlow : p.windowGlass;
            const paneAlpha = lit ? 0.9 : 0.78;
            if (archedWindows) {
              g.fillStyle(p.skylineTrim, 0.9).fillRect(wx - 4, wy + 34, 36, 6);
              g.fillStyle(paneColor, paneAlpha).fillRoundedRect(wx, wy, 28, 36, { tl: 14, tr: 14, bl: 0, br: 0 });
              g.lineStyle(2, p.ink, 0.82).lineBetween(wx + 14, wy + 2, wx + 14, wy + 36);
              g.lineBetween(wx, wy + 20, wx + 28, wy + 20);
              g.lineStyle(2.5, p.ink, 0.88).strokeRoundedRect(wx, wy, 28, 36, { tl: 14, tr: 14, bl: 0, br: 0 });
            } else {
              // Stone lintel & sill
              g.fillStyle(p.skylineTrim, 0.9).fillRect(wx - 3, wy - 5, 34, 5);
              g.fillStyle(p.skylineTrim, 0.9).fillRect(wx - 4, wy + 34, 36, 6);
              g.fillStyle(paneColor, paneAlpha).fillRect(wx, wy, 28, 34);
              // Diagonal glint highlight
              g.lineStyle(2, 0xffffff, lit ? 0.45 : 0.3).lineBetween(wx + 4, wy + 12, wx + 12, wy + 4);
              g.lineStyle(2, p.ink, 0.82).lineBetween(wx + 14, wy, wx + 14, wy + 34);
              g.lineBetween(wx, wy + 17, wx + 28, wy + 17);
              g.lineStyle(2.5, p.ink, 0.88).strokeRect(wx, wy, 28, 34);
            }
          }
        }
        x += w + 38 + Math.floor(r * 36);
      } else if (variant === 1) {
        // Biome-specific mid-height landmark structure
        const w = 210 + Math.floor(r * 55);
        const h = 142 + Math.floor(r2 * 40);
        const topY = groundY - h;

        g.fillStyle(p.skylineMid, 0.94).fillRect(x, topY, w, h + 40);
        g.fillStyle(p.skylineMidRoof, 0.95).fillRect(x - 6, topY - 12, w + 12, 14);
        g.lineStyle(3, p.ink, 0.88).strokeRect(x, topY, w, h + 40);
        g.lineStyle(2.5, p.ink, 0.88).strokeRect(x - 6, topY - 12, w + 12, 14);

        if (level === 1) {
          // L1 Schoolhouse / Rooftop Storefront with AC vent, striped awning & shutter bay
          g.fillStyle(p.steelMid, 0.94).fillRect(x + 24, topY - 34, 42, 22);
          g.lineStyle(2, p.ink, 0.85).strokeRect(x + 24, topY - 34, 42, 22);
          g.lineStyle(2, p.steelLight, 0.8).lineBetween(x + 30, topY - 26, x + 58, topY - 26);
          g.lineBetween(x + 30, topY - 20, x + 58, topY - 20);

          const awningY = topY + 58;
          const stripeW = 24;
          for (let sx = x + 12, si = 0; sx < x + w - 26; sx += stripeW, si++) {
            const sw = Math.min(stripeW, x + w - 12 - sx);
            g.fillStyle(si % 2 === 0 ? p.awningAccent : p.skylineTrim, 0.95).fillRect(sx, awningY, sw, 20);
          }
          g.lineStyle(2.5, p.ink, 0.88).strokeRect(x + 12, awningY, w - 24, 20);

          for (let wx = x + 22; wx < x + w - 46; wx += 48) {
            g.fillStyle(p.windowGlow, 0.85).fillRect(wx, topY + 18, 32, 24);
            g.lineStyle(2, p.ink, 0.86).strokeRect(wx, topY + 18, 32, 24);
            g.lineBetween(wx + 16, topY + 18, wx + 16, topY + 42);
          }

          const bayW = Math.min(92, w - 64);
          const bayX = x + Math.floor((w - bayW) / 2);
          g.fillStyle(p.steelDark, 0.92).fillRect(bayX, awningY + 24, bayW, groundY - (awningY + 24));
          g.lineStyle(2, p.steelLight, 0.45);
          for (let sy = awningY + 34; sy < groundY - 20; sy += 12) {
            g.lineBetween(bayX + 4, sy, bayX + bayW - 4, sy);
          }
          g.lineStyle(2.5, p.ink, 0.88).strokeRect(bayX, awningY + 24, bayW, groundY - (awningY + 24));
        } else if (level === 2) {
          // L2 Gothic Mausoleum Crypt with triangular pediment, iron-barred portal & stone columns
          g.fillStyle(p.skylineMidRoof, 0.96).fillTriangle(x - 6, topY - 12, x + w / 2, topY - 46, x + w + 6, topY - 12);
          g.lineStyle(2.5, p.ink, 0.88).strokeTriangle(x - 6, topY - 12, x + w / 2, topY - 46, x + w + 6, topY - 12);
          // Stone pilasters
          g.fillStyle(p.skylineTrim, 0.88).fillRect(x + 14, topY + 4, 18, h).fillRect(x + w - 32, topY + 4, 18, h);
          g.lineStyle(2, p.ink, 0.84).strokeRect(x + 14, topY + 4, 18, h).strokeRect(x + w - 32, topY + 4, 18, h);
          // Iron-barred crypt doorway
          const doorW = Math.min(86, w - 84);
          const doorX = x + Math.floor((w - doorW) / 2);
          g.fillStyle(p.windowDark, 0.92).fillRoundedRect(doorX, topY + 32, doorW, h - 18, { tl: 40, tr: 40, bl: 0, br: 0 });
          g.lineStyle(3, p.skylineTrim, 0.86).strokeRoundedRect(doorX, topY + 32, doorW, h - 18, { tl: 40, tr: 40, bl: 0, br: 0 });
          for (let bx = doorX + 14; bx < doorX + doorW - 8; bx += 14) {
            g.lineStyle(2, p.steelLight, 0.72).lineBetween(bx, topY + 44, bx, groundY);
          }
        } else if (level === 3) {
          // L3 Industrial Smelter Furnace Bay with twin exhaust stacks, riveted steel hood & glowing slag grate
          g.fillStyle(p.steelDark, 0.96).fillRect(x + 26, topY - 56, 22, 46).fillRect(x + w - 52, topY - 44, 20, 34);
          g.lineStyle(2.5, p.ink, 0.88).strokeRect(x + 26, topY - 56, 22, 46).strokeRect(x + w - 52, topY - 44, 20, 34);
          // Riveted steel visor beam
          g.fillStyle(p.steelDark, 0.96).fillRect(x + 10, topY + 42, w - 20, 18);
          g.lineStyle(2.5, p.ink, 0.88).strokeRect(x + 10, topY + 42, w - 20, 18);
          // Glowing molten furnace grates
          for (let gx = x + 22; gx < x + w - 48; gx += 54) {
            g.fillStyle(p.windowGlow, 0.92).fillRect(gx, topY + 72, 38, 42);
            g.lineStyle(2.5, p.ink, 0.9).strokeRect(gx, topY + 72, 38, 42);
            g.lineBetween(gx + 13, topY + 72, gx + 13, topY + 114);
            g.lineBetween(gx + 25, topY + 72, gx + 25, topY + 114);
          }
        } else if (level === 4) {
          // L4 Ancient Mossy Stone Sanctuary Ruin with crumbling stone arch, rose-medallion window & ivy
          for (let mx = x + 8; mx < x + w - 26; mx += 36) {
            if (hash01(mx + idx * 7) > 0.25) {
              g.fillStyle(p.skylineMid, 0.95).fillRect(mx, topY - 26, 22, 16);
              g.lineStyle(2, p.ink, 0.85).strokeRect(mx, topY - 26, 22, 16);
            }
          }
          // Glowing lavender rose-window medallion
          g.fillStyle(p.windowGlow, 0.86).fillCircle(x + w / 2, topY + 34, 20);
          g.lineStyle(3, p.ink, 0.88).strokeCircle(x + w / 2, topY + 34, 20);
          g.lineStyle(2, p.ink, 0.82).lineBetween(x + w / 2 - 20, topY + 34, x + w / 2 + 20, topY + 34);
          g.lineBetween(x + w / 2, topY + 14, x + w / 2, topY + 54);
          // Vine-draped stone sanctuary doorway
          const archW = 76;
          const archX = x + Math.floor((w - archW) / 2);
          g.fillStyle(p.windowDark, 0.88).fillRoundedRect(archX, topY + 66, archW, h - 52, { tl: 36, tr: 36, bl: 0, br: 0 });
          g.lineStyle(4, p.skylineTrim, 0.86).strokeRoundedRect(archX, topY + 66, archW, h - 52, { tl: 36, tr: 36, bl: 0, br: 0 });
          g.lineStyle(3, 0x3b6e4c, 0.9);
          g.lineBetween(x + 22, topY - 4, x + 28, topY + 58);
          g.lineBetween(x + w - 26, topY - 4, x + w - 34, topY + 66);
        } else {
          // L6 Dread Citadel Void Bastion with spiked iron battlements & glowing amethyst rift slits
          for (let sx = x + 16; sx < x + w - 16; sx += 34) {
            g.fillStyle(p.skylineMidRoof, 0.96).fillTriangle(sx - 10, topY - 12, sx, topY - 38, sx + 10, topY - 12);
            g.lineStyle(2, p.ink, 0.88).strokeTriangle(sx - 10, topY - 12, sx, topY - 38, sx + 10, topY - 12);
          }
          for (let vx = x + 28; vx < x + w - 36; vx += 44) {
            g.fillStyle(p.windowGlow, 0.92).fillRect(vx, topY + 24, 14, 68);
            g.lineStyle(2.5, p.ink, 0.9).strokeRect(vx, topY + 24, 14, 68);
          }
        }

        x += w + 46 + Math.floor(r * 34);
      } else if (variant === 2) {
        // Solid stone/brick viaduct bay with crisp stone keystone arch rim & iron railing parapet
        const w = 215;
        const wallH = 128 + Math.floor(r * 38);
        const topY = groundY - wallH;

        g.fillStyle(p.skylineMidAlt, 0.94).fillRect(x, topY, w, wallH + 40);
        // Heavy stone coping cornice + decorative crenellation / iron rail on top
        g.fillStyle(p.skylineTrim, 0.94).fillRect(x - 5, topY - 10, w + 10, 12);
        g.lineStyle(3, p.ink, 0.88).strokeRect(x, topY, w, wallH + 40);
        g.lineStyle(2.5, p.ink, 0.88).strokeRect(x - 5, topY - 10, w + 10, 12);
        // Railing along top of viaduct
        g.lineStyle(2.5, p.ink, 0.8).lineBetween(x + 4, topY - 24, x + w - 4, topY - 24);
        for (let rx = x + 12; rx <= x + w - 12; rx += 26) {
          g.lineBetween(rx, topY - 24, rx, topY - 10);
        }
        // Deep shadowed masonry alcove with highlighted stone arch border & keystone
        g.fillStyle(p.windowDark, 0.86).fillRoundedRect(x + 42, topY + 24, w - 84, wallH - 12, { tl: 48, tr: 48, bl: 0, br: 0 });
        g.lineStyle(5, p.skylineTrim, 0.88).strokeRoundedRect(x + 42, topY + 24, w - 84, wallH - 12, { tl: 48, tr: 48, bl: 0, br: 0 });
        g.lineStyle(2.5, p.ink, 0.9).strokeRoundedRect(x + 39, topY + 21, w - 78, wallH - 9, { tl: 50, tr: 50, bl: 0, br: 0 });
        // Keystone block at top of arch
        g.fillStyle(p.skylineTrim, 0.95).fillRect(x + w / 2 - 9, topY + 14, 18, 16);
        g.lineStyle(2, p.ink, 0.88).strokeRect(x + w / 2 - 9, topY + 14, 18, 16);

        x += w + 40 + Math.floor(r2 * 40);
      } else {
        // Open scenic sightline bay: low stone wall + wrought-iron fence + crisp utility pole & wires
        const spanW = 220;
        const wallTop = groundY - 82;
        // Low brick/stone knee-wall
        g.fillStyle(p.skylineMid, 0.94).fillRect(x, wallTop, spanW, 110);
        g.fillStyle(p.skylineTrim, 0.92).fillRect(x - 3, wallTop - 6, spanW + 6, 8);
        g.lineStyle(2.5, p.ink, 0.86).strokeRect(x, wallTop, spanW, 110);
        // Iron fence pickets above knee-wall
        g.lineStyle(3, p.ink, 0.82).lineBetween(x + 6, wallTop - 36, x + spanW - 6, wallTop - 36);
        for (let px = x + 12; px <= x + spanW - 12; px += 18) {
          g.lineStyle(2.5, p.ink, 0.8).lineBetween(px, wallTop - 42, px, wallTop - 4);
        }
        // Crisp wooden utility pole with crossbars & insulators
        const poleX = x + Math.floor(spanW * 0.5);
        g.fillStyle(p.woodMid, 0.96).fillRect(poleX - 5, groundY - 270, 10, 290);
        g.lineStyle(2.5, p.ink, 0.88).strokeRect(poleX - 5, groundY - 270, 10, 290);
        g.fillStyle(p.woodDark, 0.96).fillRect(poleX - 32, groundY - 248, 64, 7);
        g.fillStyle(p.woodDark, 0.96).fillRect(poleX - 24, groundY - 228, 48, 6);
        g.lineStyle(2, p.ink, 0.85).strokeRect(poleX - 32, groundY - 248, 64, 7);
        // Subtle overhead telegraph lines extending left & right
        g.lineStyle(1.5, p.ink, 0.42);
        g.lineBetween(poleX - 28, groundY - 246, x - 38, groundY - 234);
        g.lineBetween(poleX + 28, groundY - 246, x + spanW + 38, groundY - 234);

        x += spanW + 28;
      }
      idx += 1;
    }
  }

  private buildForegroundFrames() {
    // Keep foreground framing completely clear of HUD health bar & ground tiles
    // so the solid inked mid/far parallax buildings and action lane stay crisp.
    this.fgGfx.clear();
  }

  update(now: number) {
    const g = this.farAnimGfx;
    g.clear();
    const camLeft = this.scene.cameras.main.scrollX * 0.34 - 220;
    const camRight = camLeft + this.scene.cameras.main.width + 440;
    const t = this.reducedMotion.matches ? 0 : now;

    // Sweeping watchtower searchlight cones
    for (const s of this.searchlights) {
      if (s.x < camLeft - 240 || s.x > camRight + 240) continue;
      const angle = s.baseAngle + Math.sin(t * s.speed + s.phase) * s.sweep;
      const spread = 0.14;
      const x1 = s.x + Math.cos(angle - spread) * s.length;
      const y1 = s.y + Math.sin(angle - spread) * s.length;
      const x2 = s.x + Math.cos(angle + spread) * s.length;
      const y2 = s.y + Math.sin(angle + spread) * s.length;
      g.fillStyle(this.palette.searchlight, 0.085).fillTriangle(s.x, s.y, x1, y1, x2, y2);
      g.fillStyle(this.palette.searchlight, 0.45).fillCircle(s.x, s.y, 4.5);
    }

    // Gently rising chimney smoke puffs
    for (const c of this.chimneys) {
      if (c.x < camLeft || c.x > camRight) continue;
      for (let i = 0; i < 4; i++) {
        const life = ((t * 0.00028 + c.phase + i * 0.25) % 1);
        const px = c.x + Math.sin(life * 5 + c.phase) * 14 + life * 26;
        const py = c.y - life * 78;
        const r = 7 + life * 16;
        const alpha = (1 - life) * 0.22;
        g.fillStyle(this.palette.smoke, alpha).fillCircle(px, py, r);
      }
    }
  }

  destroy() {
    this.farGfx.destroy();
    this.farAnimGfx.destroy();
    this.midGfx.destroy();
    this.fgGfx.destroy();
  }
}
