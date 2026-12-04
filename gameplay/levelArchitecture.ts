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

interface ParallaxBuildingSpec {
  key: string;
  animated: boolean;
  fps?: number;
  tint?: number;
  baseScale?: number;
  yOffset?: number;
}

function parallaxBuildingCatalog(level: number): {
  far: ParallaxBuildingSpec[];
  mid: ParallaxBuildingSpec[];
  farTint: number;
} {
  if (level === 2) {
    return {
      farTint: 0x7c9eb0,
      far: [
        { key: "pb_l2_mausoleum", animated: true, fps: 5, baseScale: 0.72 },
        { key: "pb_l1_townhouse", animated: false, tint: 0x89a8b8, baseScale: 0.66 },
        { key: "pb_l4_cottage", animated: false, tint: 0x7e9eb0, baseScale: 0.68 }
      ],
      mid: [
        { key: "pb_l2_mausoleum", animated: true, fps: 5, baseScale: 0.98 },
        { key: "pb_l1_townhouse", animated: true, fps: 5, tint: 0x99b8c8, baseScale: 0.86 },
        { key: "pb_l2_mausoleum", animated: true, fps: 4.5, baseScale: 0.90 },
        { key: "pb_l4_cottage", animated: true, fps: 5, tint: 0x92b0c2, baseScale: 0.88 }
      ]
    };
  }
  if (level === 3) {
    return {
      farTint: 0xc48b78,
      far: [
        { key: "pb_l3_foundry", animated: true, fps: 6, baseScale: 0.72 },
        { key: "pb_l1_townhouse", animated: false, tint: 0xbd8474, baseScale: 0.66 },
        { key: "pb_l1_workshop", animated: false, tint: 0xc98f7a, baseScale: 0.70 }
      ],
      mid: [
        { key: "pb_l3_foundry", animated: true, fps: 6, baseScale: 1.0 },
        { key: "pb_l1_townhouse", animated: true, fps: 5, tint: 0xdca898, baseScale: 0.86 },
        { key: "pb_l3_foundry", animated: true, fps: 5.5, baseScale: 0.92 },
        { key: "pb_l1_workshop", animated: true, fps: 6, tint: 0xe6b49e, baseScale: 0.92 }
      ]
    };
  }
  if (level === 4) {
    return {
      farTint: 0x8fb09c,
      far: [
        { key: "pb_l4_cottage", animated: true, fps: 5, baseScale: 0.70 },
        { key: "pb_l2_mausoleum", animated: false, tint: 0x88a898, baseScale: 0.70 },
        { key: "pb_l1_townhouse", animated: false, tint: 0x8ba896, baseScale: 0.65 }
      ],
      mid: [
        { key: "pb_l4_cottage", animated: true, fps: 5, baseScale: 0.98 },
        { key: "pb_l1_townhouse", animated: true, fps: 5, tint: 0xa4c0ae, baseScale: 0.85 },
        { key: "pb_l4_cottage", animated: true, fps: 4.5, baseScale: 0.90 },
        { key: "pb_l2_mausoleum", animated: true, fps: 5, tint: 0x9ebaa8, baseScale: 0.92 }
      ]
    };
  }
  if (level === 6) {
    return {
      farTint: 0x8b77bd,
      far: [
        { key: "pb_l6_citadel", animated: true, fps: 6, baseScale: 0.74 },
        { key: "pb_l2_mausoleum", animated: false, tint: 0x8c78bf, baseScale: 0.70 },
        { key: "pb_l3_foundry", animated: false, tint: 0x7e6aad, baseScale: 0.68 }
      ],
      mid: [
        { key: "pb_l6_citadel", animated: true, fps: 6, baseScale: 1.02 },
        { key: "pb_l2_mausoleum", animated: true, fps: 5, tint: 0xa28ed8, baseScale: 0.92 },
        { key: "pb_l6_citadel", animated: true, fps: 5.5, baseScale: 0.94 },
        { key: "pb_l3_foundry", animated: true, fps: 6, tint: 0x9682c8, baseScale: 0.90 }
      ]
    };
  }
  // Level 1: Rooftop Recess — warm sunlit hand-drawn neighborhood houses, townhouses, workshops & schoolhouses!
  return {
    farTint: 0xbcd0e8,
    far: [
      { key: "pb_l1_schoolhouse", animated: false, baseScale: 0.70 },
      { key: "pb_l1_cottage", animated: true, fps: 4.5, baseScale: 0.68 },
      { key: "pb_l1_workshop", animated: true, fps: 5, baseScale: 0.68 },
      { key: "pb_l1_townhouse", animated: false, baseScale: 0.64 }
    ],
    mid: [
      { key: "pb_l1_cottage", animated: true, fps: 5, baseScale: 0.96 },
      { key: "pb_l1_townhouse", animated: true, fps: 5, baseScale: 0.88 },
      { key: "pb_l1_workshop", animated: true, fps: 6, baseScale: 0.94 },
      { key: "pb_l1_schoolhouse", animated: false, baseScale: 0.96 }
    ]
  };
}

/**
 * 3-layer living parallax backdrop built from generated hand-drawn & multi-frame
 * animated building spritesheets (with sweeping searchlight cones behind the skyline),
 * completely replacing flat procedural SVG-style buildings across all 5 ground levels.
 */
export class LivingParallaxBackdrop {
  private farAnimGfx: Phaser.GameObjects.Graphics;
  private sprites: Phaser.GameObjects.GameObject[] = [];
  private searchlights: SearchlightNode[] = [];
  private palette: ArchPalette;
  private reducedMotion: MediaQueryList;

  constructor(private scene: Phaser.Scene, level: number, worldWidth: number) {
    this.palette = paletteFor(level);
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.farAnimGfx = scene.add.graphics().setScrollFactor(0.34, 0).setDepth(-20);

    const farSpan = Math.ceil(worldWidth * 0.34) + 1600;
    const midSpan = Math.ceil(worldWidth * 0.62) + 1700;

    this.ensureBuildingAnims();
    this.buildFarSkyline(farSpan, level);
    this.buildNearMidground(midSpan, level);
  }

  private ensureBuildingAnims() {
    const animDefs: Array<{ key: string; fps: number }> = [
      { key: "pb_l1_cottage", fps: 5 },
      { key: "pb_l1_townhouse", fps: 5 },
      { key: "pb_l1_workshop", fps: 6 },
      { key: "pb_l2_mausoleum", fps: 5 },
      { key: "pb_l3_foundry", fps: 6 },
      { key: "pb_l4_cottage", fps: 5 },
      { key: "pb_l6_citadel", fps: 6 }
    ];
    for (const def of animDefs) {
      const animKey = `${def.key}_loop`;
      if (this.scene.anims.exists(animKey) || !this.scene.textures.exists(def.key)) continue;
      const tex = this.scene.textures.get(def.key);
      if (tex.frameTotal <= 2) continue;
      this.scene.anims.create({
        key: animKey,
        frames: this.scene.anims.generateFrameNumbers(def.key, { start: 0, end: 5 }),
        frameRate: def.fps,
        repeat: -1
      });
    }
  }

  private spawnBuilding(
    spec: ParallaxBuildingSpec,
    x: number,
    baseY: number,
    scrollFactor: number,
    depth: number,
    scale: number,
    flipX: boolean,
    alpha: number,
    tint: number | undefined,
    startFrame: number
  ): number {
    if (!this.scene.textures.exists(spec.key)) {
      return 260 * scale;
    }
    const animKey = `${spec.key}_loop`;
    const canAnimate = spec.animated && !this.reducedMotion.matches && this.scene.anims.exists(animKey);

    let obj: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
    if (canAnimate) {
      const spr = this.scene.add
        .sprite(x, baseY + (spec.yOffset ?? 0), spec.key, startFrame % 6)
        .setOrigin(0.5, 1)
        .setScale(scale)
        .setFlipX(flipX)
        .setScrollFactor(scrollFactor, 0)
        .setDepth(depth)
        .setAlpha(alpha);
      spr.play({ key: animKey, startFrame: startFrame % 6, frameRate: spec.fps });
      obj = spr;
    } else {
      obj = this.scene.add
        .image(x, baseY + (spec.yOffset ?? 0), spec.key, spec.animated ? 0 : undefined)
        .setOrigin(0.5, 1)
        .setScale(scale)
        .setFlipX(flipX)
        .setScrollFactor(scrollFactor, 0)
        .setDepth(depth)
        .setAlpha(alpha);
    }

    if (tint !== undefined && tint !== 0xffffff) {
      obj.setTint(tint);
    }
    this.sprites.push(obj);
    return Math.round(330 * scale);
  }

  private buildFarSkyline(span: number, level: number) {
    const catalog = parallaxBuildingCatalog(level);
    const baseY = 588;
    let x = -40;
    let idx = 0;

    while (x < span) {
      const r = hash01(idx * 37 + level * 101);
      const r2 = hash01(idx * 89 + level * 17);
      const spec = catalog.far[idx % catalog.far.length];
      const scale = (spec.baseScale ?? 0.68) * (0.92 + r2 * 0.16);
      const flipX = idx % 3 === 1;
      const tint = spec.tint ?? catalog.farTint;

      const drawnW = this.spawnBuilding(
        spec,
        x + 120 * scale,
        baseY,
        0.34,
        -19,
        scale,
        flipX,
        0.84,
        tint,
        idx
      );

      if (idx % 4 === 0) {
        this.searchlights.push({
          x: x + drawnW * 0.5,
          y: baseY - drawnW * 0.72,
          baseAngle: -Math.PI * 0.5 + (r - 0.5) * 0.4,
          sweep: 0.42 + r * 0.24,
          speed: 0.00065 + r * 0.00045,
          phase: idx * 1.7,
          length: 280 + r * 110
        });
      }

      x += Math.round(drawnW * 0.94) + 46 + Math.floor(r * 74);
      idx += 1;
    }
  }

  private buildNearMidground(span: number, level: number) {
    const catalog = parallaxBuildingCatalog(level);
    const groundY = 594;
    let x = 80;
    let idx = 0;

    while (x < span) {
      const r = hash01(idx * 59 + level * 71);
      const r2 = hash01(idx * 97 + level * 29);
      const spec = catalog.mid[idx % catalog.mid.length];
      const scale = (spec.baseScale ?? 0.92) * (0.93 + r2 * 0.14);
      const flipX = idx % 2 === 1;

      const drawnW = this.spawnBuilding(
        spec,
        x + 150 * scale,
        groundY,
        0.62,
        -9,
        scale,
        flipX,
        0.96,
        spec.tint,
        idx * 2 + 1
      );

      // Leave breathing room between midground buildings so the painted sky & far skyline peek through!
      const scenicGap = idx % 3 === 2 ? 120 + Math.floor(r * 90) : 34 + Math.floor(r * 58);
      x += Math.round(drawnW * 0.96) + scenicGap;
      idx += 1;
    }
  }

  update(now: number) {
    const g = this.farAnimGfx;
    g.clear();
    const camLeft = this.scene.cameras.main.scrollX * 0.34 - 220;
    const camRight = camLeft + this.scene.cameras.main.width + 440;
    const t = this.reducedMotion.matches ? 0 : now;

    // Sweeping watchtower searchlight cones behind the far hand-drawn skyline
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
  }

  destroy() {
    this.farAnimGfx.destroy();
    for (const obj of this.sprites) {
      obj.destroy();
    }
    this.sprites = [];
  }
}
