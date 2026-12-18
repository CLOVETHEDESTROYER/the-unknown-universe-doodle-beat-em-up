import Phaser from 'phaser';

const TERRAIN_PALETTES: Record<number, { ink: number; mineral: number; haze: number }> = {
  1: { ink: 0x422d64, mineral: 0xdec9f4, haze: 0xffe3a5 },
  2: { ink: 0x182c32, mineral: 0x9ac694, haze: 0xa9cdb9 },
  3: { ink: 0x3e1f26, mineral: 0xffa15a, haze: 0xf18a54 },
  4: { ink: 0x253b32, mineral: 0xbdd3a1, haze: 0xb7c6a7 },
  5: { ink: 0x202946, mineral: 0xa8b7d8, haze: 0xb0bce5 },
  6: { ink: 0x211c3d, mineral: 0xb991df, haze: 0xae9af7 },
};

function grain(seed: number) {
  return ((Math.imul(seed ^ (seed >>> 13), 1597334677) >>> 0) % 997) / 997;
}

/** Break up tile repetition while leaving the walkable top edge easy to read. */
export function drawTerrainDetail(art: Phaser.GameObjects.Graphics, rect: { x: number; y: number; w: number; h: number }, level: number) {
  const { ink, mineral } = TERRAIN_PALETTES[level];
  const { x, y, w, h } = rect;
  for (let offset = 16; offset < w - 12; offset += 84) {
    const variation = grain(x + y + offset);
    const px = x + offset + variation * 8;
    const seamY = y + 12 + variation * 12;
    art.lineStyle(1, ink, .38).lineBetween(px, seamY, px + 7, seamY + 4)
      .lineBetween(px + 7, seamY + 4, px + 3, seamY + 9);
    art.lineStyle(2, mineral, .32).lineBetween(px + 11, seamY + 8, px + 20, seamY + 5);
    if (h <= 56 && variation > .32) {
      const edge = y + h - 2;
      art.fillStyle(ink, .48).fillRect(px - 5, edge, 18, 4 + variation * 3);
    } else if (h > 56 && variation > .36) {
      const py = y + 30 + grain(x + offset * 5) * Math.min(h - 38, 54);
      art.lineStyle(2, ink, .26).lineBetween(px, py, px + 12, py + 6)
        .lineBetween(px + 12, py + 6, px + 18, py + 3);
    }
  }
}

/** Distant stipple and haze baked once into a reusable TileSprite (zero per-frame earcut). */
export function addBackdropDetail(scene: Phaser.Scene, level: number, span: number) {
  const { haze } = TERRAIN_PALETTES[level];
  const key = `backdrop_stipple_l${level}`;
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    for (let x = 0; x < 512; x += 64) {
      const px = (x + grain(x + level) * 40) % 512;
      const py = 12 + grain(x + level * 31) * 224;
      g.fillStyle(haze, .13).fillCircle(px, py, 1 + grain(x + 32) * 2.5);
      if (grain(x + 12) > .42) {
        g.fillStyle(haze, .025).fillEllipse(px, py + 20, 120 + grain(x + 8) * 160, 10 + grain(x + 16) * 18);
      }
    }
    g.generateTexture(key, 512, 256);
    g.destroy();
  }
  return scene.add.tileSprite(0, 200, span, 320, key).setTileScale(1, 320 / 256).setOrigin(0, 0).setScrollFactor(.44, 0).setDepth(-16);
}

/**
 * TileSprite owns a power-of-two canvas and GPU pattern for every instance.
 * Prepare the pattern at its displayed size first, rather than duplicating
 * the full-resolution source artwork for every ledge in a level.
 */
export function addTerrainTiles(
  scene: Phaser.Scene, x: number, y: number, width: number, height: number,
  key: string, frame?: string, scaleX = 1, scaleY = scaleX,
): Phaser.GameObjects.TileSprite {
  const source = scene.textures.getFrame(key, frame);
  const repeatWidth = source.width * scaleX;
  const repeatHeight = source.height * scaleY;
  const patternWidth = Math.min(512, Phaser.Math.Pow2.GetNext(Math.max(16, Math.ceil(repeatWidth))));
  const patternHeight = Math.min(512, Phaser.Math.Pow2.GetNext(Math.max(16, Math.ceil(repeatHeight))));
  const patternKey = `terrain:${JSON.stringify([key, frame, patternWidth, patternHeight])}`;

  if (!scene.textures.exists(patternKey)) {
    const image = source.source.image;
    if (image instanceof Uint8Array) throw new Error(`Terrain requires image artwork: ${key}`);
    const pattern = scene.textures.createCanvas(patternKey, patternWidth, patternHeight);
    if (!pattern) throw new Error(`Unable to create terrain pattern: ${key}`);
    pattern.context.drawImage(image, source.cutX, source.cutY,
      source.cutWidth, source.cutHeight, 0, 0, patternWidth, patternHeight);
    pattern.refresh();
  }

  return scene.add.tileSprite(x, y, width, height, patternKey)
    .setTileScale(repeatWidth / patternWidth, repeatHeight / patternHeight);
}
