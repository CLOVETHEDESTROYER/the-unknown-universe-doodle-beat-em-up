import Phaser from "phaser";
import { addForegroundTiles, FOREGROUND_TEXTURE, hasForegroundArt } from './foregroundArt';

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
  skylineTrim: number;
  awningAccent: number;
  fgDark: number;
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
    skylineTrim: 0xc9b9c8,
    awningAccent: 0xd96b52,
    fgDark: 0x1a1329,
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
    skylineTrim: 0x83a4b0,
    awningAccent: 0x5d7a9c,
    fgDark: 0x0f1b21,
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
    skylineTrim: 0xc28167,
    awningAccent: 0xd96b2b,
    fgDark: 0x1f0d10,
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
    skylineTrim: 0x98b09b,
    awningAccent: 0x8e6ba8,
    fgDark: 0x131c18,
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
    skylineTrim: 0x9382cc,
    awningAccent: 0xa855f7,
    fgDark: 0x110c24,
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

  if (hasForegroundArt(scene)) {
    if (support === 'bunker') {
      addForegroundTiles(scene, x + 6, bottom - 2, w - 12, Math.max(32, floorY - bottom + 2), 'face', 135, 76)
        .setDepth(0).setTint(p.brickHighlight);
      if (rect.railing !== false) {
        const count = Math.max(1, Math.floor(w / 90));
        for (let i = 0; i < count; i++) {
          scene.add.image(x + w * (i + 0.5) / count, y + 2, FOREGROUND_TEXTURE, 'barricade')
            .setOrigin(0.5, 1).setDisplaySize(Math.min(74, w / count - 5), 23).setDepth(0.6).setTint(0xd6d0c9);
        }
      }
    } else {
      const beamHeight = support === 'truss' ? 30 : 19;
      addForegroundTiles(scene, x + 2, bottom - 3, w - 4, beamHeight, 'bridge', 140, beamHeight).setDepth(0);
      const inset = Math.min(25, w / 4);
      const columns = support === 'cantilever-left' ? [x + inset] : support === 'cantilever-right' ? [x + w - inset]
        : w >= 300 ? [x + inset, x + w / 2, x + w - inset] : w >= 150 ? [x + inset, x + w - inset] : [x + w / 2];
      for (const columnX of columns) {
        const top = bottom + beamHeight - 9;
        const height = Math.min(findFloorBelow(columnX, bottom, allPlatforms), 600) - top;
        if (height < 12) continue;
        scene.add.image(columnX, top, FOREGROUND_TEXTURE, 'pier').setOrigin(0.5, 0)
          .setDisplaySize(Math.min(52, Math.max(24, height * 0.42)), height + 2).setDepth(-0.2);
      }
      const wantsRail = rect.railing ?? ['cantilever-left', 'cantilever-right', 'truss'].includes(support);
      if (wantsRail) drawRailing(railGfx, x, y, w, p);
    }
    if (rect.ladderSide) {
      const lx = rect.ladderSide === 'left' ? x + 12 : x + w - 34;
      drawLadder(railGfx, lx, y + 2, findFloorBelow(lx + 11, bottom, allPlatforms), p);
    }
    return;
  }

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
