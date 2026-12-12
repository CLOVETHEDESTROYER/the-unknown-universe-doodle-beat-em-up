import type Phaser from 'phaser';

const sceneryKey = (level: number) => `parallax-scenery-${level}`;

export function loadParallaxScenery(loader: Phaser.Loader.LoaderPlugin, level: number) {
  const path = `/parallax-scenery-v2/level-${level}`;
  loader.atlas(sceneryKey(level), `${path}.webp`, `${path}.json`);
  if (level === 1) {
    loader.spritesheet('scenery-rooftop-workshop', '/parallax-buildings/l1-workshop-anim.webp', { frameWidth: 384, frameHeight: 384 });
  }
}

// Quadrants of each level's source sheet, in reading order. Sizes are heights in world pixels.
type Landmark = readonly [frame: string, height: number];
type GroundScenery = { far: Landmark[]; near: Landmark[]; tint: number; gap: number };

const GROUND_SCENERY: Record<number, GroundScenery> = {
  1: { far: [['1', 149], ['0', 230], ['2', 112]], near: [['1', 225], ['3', 180], ['0', 281], ['workshop', 255], ['2', 158]], tint: 0xd8e1ee, gap: 73 },
  2: { far: [['0', 225], ['2', 140], ['1', 126]], near: [['1', 186], ['3', 218], ['0', 323], ['2', 231]], tint: 0xc3d4e0, gap: 63 },
  3: { far: [['1', 251], ['2', 114], ['0', 153]], near: [['0', 258], ['2', 160], ['1', 335], ['3', 242]], tint: 0xefb79d, gap: 68 },
  4: { far: [['1', 274], ['3', 240], ['0', 243]], near: [['0', 401], ['3', 363], ['2', 225], ['1', 372]], tint: 0xb7b5cc, gap: 28 },
  6: { far: [['3', 254], ['1', 137], ['0', 215]], near: [['0', 326], ['1', 233], ['2', 295], ['3', 362]], tint: 0xb7a1db, gap: 63 },
};

/** Scenic landmarks are camera-relative decoration, with no physics bodies. */
export function addGroundParallaxScenery(scene: Phaser.Scene, level: number, worldWidth: number, autumn: boolean) {
  const spec = GROUND_SCENERY[level];
  const key = sceneryKey(level);
  if (!spec || !scene.textures.exists(key)) return;

  const workshop = 'scenery-rooftop-workshop';
  const workshopLoop = `${workshop}-loop`;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (level === 1 && !reducedMotion && scene.textures.exists(workshop) && !scene.anims.exists(workshopLoop)) {
    scene.anims.create({ key: workshopLoop, frames: scene.anims.generateFrameNumbers(workshop, { start: 0, end: 5 }), frameRate: 6, repeat: -1 });
  }

  const addRow = (landmarks: Landmark[], speed: number, depth: number, baseline: number, start: number, tint: number, alpha: number) => {
    let x = start;
    for (let index = 0; x < worldWidth * speed + 2200; index++) {
      const [frame, height] = landmarks[index % landmarks.length];
      const isWorkshop = frame === 'workshop';
      const texture = isWorkshop ? workshop : key;
      if (!scene.textures.exists(texture)) { x += 300; continue; }
      const textureFrame = isWorkshop ? 0 : frame;
      const source = scene.textures.getFrame(texture, textureFrame);
      const scale = height / source.height * (0.94 + (index * 13 % 9) * 0.017);
      const y = baseline - (index * 37 % 4) * 8;
      const prop = isWorkshop && !reducedMotion && scene.anims.exists(workshopLoop)
        ? scene.add.sprite(x, y, texture, textureFrame).play(workshopLoop)
        : scene.add.image(x, y, texture, textureFrame);
      prop.setOrigin(0, 1).setScale(scale).setFlipX(index % 3 === 2)
        .setScrollFactor(speed, 0).setDepth(depth).setTint(tint).setAlpha(alpha);
      x += source.width * scale + spec.gap + (index * 39 % 92) + (index % 4 === 3 ? 90 : 0);
    }
  };

  addRow(spec.far, 0.34, -19, 541, -42, autumn ? 0xead0b3 : spec.tint, 0.55);
  addRow(spec.near, 0.62, -9, 568, 98, autumn ? 0xffdfb9 : 0xffffff, level === 4 ? 0.86 : 0.8);
}

const ORBIT_SCENERY = [
  { frame: '1', start: 270, y: 161, height: 106, speed: 0.17, alpha: 0.67 },
  { frame: '2', start: 810, y: 410, height: 144, speed: 0.21, alpha: 0.58 },
  { frame: '0', start: 1460, y: 193, height: 92, speed: 0.36, alpha: 0.52 },
  { frame: '3', start: 1920, y: 426, height: 124, speed: 0.36, alpha: 0.58 },
  { frame: '0', start: 2360, y: 303, height: 70, speed: 0.17, alpha: 0.46 },
] as const;

export function addOrbitParallaxScenery(scene: Phaser.Scene, level: number) {
  const key = sceneryKey(level);
  if (!scene.textures.exists(key)) return () => {};
  const props = ORBIT_SCENERY.map(spec => {
    const image = scene.add.image(0, spec.y, key, spec.frame).setDepth(spec.speed > 0.3 ? -22 : -36);
    image.setScale(spec.height / image.height).setVisible(false);
    return { image, spec };
  });
  return (travel: number, visibility: number, viewWidth: number) => {
    const cycle = Math.max(2800, viewWidth + 760);
    const edge = (1024 - viewWidth) / 2;
    for (const { image, spec } of props) {
      const phase = ((spec.start - travel * spec.speed) % cycle + cycle) % cycle;
      image.setX(edge - 300 + phase).setAlpha(visibility * spec.alpha).setVisible(visibility > 0);
    }
  };
}
