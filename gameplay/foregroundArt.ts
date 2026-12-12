import type Phaser from 'phaser';
import { addTerrainTiles } from './terrainTextures';

export const FOREGROUND_TEXTURE = 'course-foreground';
type ForegroundFrame = 'platform' | 'cap' | 'face' | 'bridge' | 'barrel' | 'barricade' | 'pier' | 'crate';

export function loadForegroundArt(loader: Phaser.Loader.LoaderPlugin, level: number) {
  const url = `/foreground-v1/level-${level}`;
  loader.atlas(FOREGROUND_TEXTURE, `${url}.webp`, `${url}.json`);
}

export function hasForegroundArt(scene: Phaser.Scene) {
  return scene.textures.exists(FOREGROUND_TEXTURE);
}

export function foregroundArt(scene: Phaser.Scene, frame: ForegroundFrame, fallback: string): [texture: string, frame?: string] {
  return hasForegroundArt(scene) ? [FOREGROUND_TEXTURE, frame] : [fallback];
}

/** Pattern placement is independent of the size and position of the physics body. */
export function addForegroundTiles(
  scene: Phaser.Scene, x: number, y: number, width: number, height: number,
  frame: 'platform' | 'cap' | 'face' | 'bridge', repeatWidth: number, repeatHeight: number,
) {
  const source = scene.textures.getFrame(FOREGROUND_TEXTURE, frame);
  return addTerrainTiles(scene, x, y, width, height, FOREGROUND_TEXTURE, frame,
    repeatWidth / source.width, repeatHeight / source.height).setOrigin(0);
}
