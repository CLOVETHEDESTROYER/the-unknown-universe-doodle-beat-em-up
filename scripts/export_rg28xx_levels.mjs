/**
 * Export exact Level 1-6 campaign layouts (Ground L1/L2/L3/L4/L6 + Flight L5)
 * and all 11 playable hero configs from the TypeScript source into Lua tables
 * for the native Anbernic RG28XX (Knulli / PortMaster / LÖVE 11.5) port.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const OUT_DATA_DIR = path.join(ROOT, 'rg28xx-port', 'unknownuniverse', 'gamedata', 'data');
fs.mkdirSync(OUT_DATA_DIR, { recursive: true });

async function loadTs(entry) {
  const res = await build({
    entryPoints: [path.join(ROOT, entry)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    plugins: [
      {
        name: 'stub-phaser',
        setup(b) {
          b.onResolve({ filter: /^phaser$/ }, () => ({ path: 'phaser', namespace: 'stub-phaser' }));
          b.onLoad({ filter: /.*/, namespace: 'stub-phaser' }, () => ({
            contents: 'export default { Math: { Clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } };',
          }));
        },
      },
    ],
  });
  const code = res.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

function toLua(val, indent = 0) {
  const pad = '  '.repeat(indent);
  const padNext = '  '.repeat(indent + 1);
  if (val === null || val === undefined) return 'nil';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '0';
    return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
  }
  if (typeof val === 'string') {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return '{}';
    const compact = val.every((v) => typeof v !== 'object' || v === null);
    if (compact && val.length <= 8) {
      return `{ ${val.map((v) => toLua(v, 0)).join(', ')} }`;
    }
    const items = val.map((v) => `${padNext}${toLua(v, indent + 1)}`);
    return `{\n${items.join(',\n')}\n${pad}}`;
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val).filter(([, v]) => v !== undefined);
    if (entries.length === 0) return '{}';
    const compact = entries.every(([, v]) => typeof v !== 'object' || v === null) && entries.length <= 7;
    if (compact) {
      return `{ ${entries.map(([k, v]) => `${formatKey(k)} = ${toLua(v, 0)}`).join(', ')} }`;
    }
    const lines = entries.map(([k, v]) => `${padNext}${formatKey(k)} = ${toLua(v, indent + 1)}`);
    return `{\n${lines.join(',\n')}\n${pad}}`;
  }
  return 'nil';
}

function formatKey(k) {
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k)) return k;
  if (/^\d+$/.test(k)) return `[${k}]`;
  return `[${JSON.stringify(k)}]`;
}

const levelsMod = await loadTs('gameplay/platformerLevels.ts');
const cratesMod = await loadTs('gameplay/supplyCrates.ts');
const flightMod = await loadTs('gameplay/flight.ts');
const flightCratesMod = await loadTs('gameplay/flightSupplyCrates.ts');
const charsMod = await loadTs('characters.ts');
const specialsMod = await loadTs('gameplay/signatureSpecials.ts');

const CHAPTER_SWEEP_TITLES = {
  1: 'Scratch Scavenger',
  2: 'Crypt Collector',
  3: 'Furnace Hoarder',
  4: 'Witchwood Forager',
  5: 'Starbreak Sweeper',
  6: 'Dread Completionist',
};

const LEVEL_MUSIC = {
  1: 'assets/audio/music/alley-blaster-party.mp3',
  2: 'assets/audio/music/dark-dragon-dragons-breath.mp3',
  3: 'assets/audio/music/cinder-colossus-heart-of-the-furnace.mp3',
  4: 'assets/audio/music/witchwood-level.mp3',
  5: 'assets/audio/music/starbreak-overdrive.mp3',
  6: 'assets/audio/music/dread-planet-level.mp3',
};

const BOSS_MUSIC = {
  dark_dragon: 'assets/audio/music/dark-dragon-dragons-breath.mp3',
  killinas_daughter: 'assets/audio/music/killinas-daughter-the-brooding-collosus.mp3',
  ink_behemoth: 'assets/audio/music/cinder-colossus-heart-of-the-furnace.mp3',
  kilina: 'assets/audio/music/kilina-boss.mp3',
  void_regent: 'assets/audio/music/dread-planet-level.mp3',
  void_pursuer: 'assets/audio/music/void-pursuer.mp3',
};

const groundExport = {};
for (const lv of [1, 2, 3, 4, 6]) {
  const plan = levelsMod.LEVELS[lv];
  const rewardRoute = levelsMod.ORIGINAL_REWARD_ROUTES?.[lv] ?? plan;
  const crates = cratesMod.supplyCratePlans(lv, rewardRoute.endX, rewardRoute, []);

  // Keep every real platform, moving platform, spring pad, hazard, checkpoint, enemy, boss, gem, and supply crate
  const platforms = plan.platforms.map((p) => ({
    x: Math.round(p.x),
    y: Math.round(p.y),
    w: Math.round(p.w),
    h: Math.round(p.h),
    oneWay: p.h <= 56,
  }));

  const movingPlatforms = (plan.movingPlatforms ?? []).map((p) => ({
    x: Math.round(p.x),
    y: Math.round(p.y),
    w: Math.round(p.w),
    h: Math.round(p.h),
    travel: Math.round(p.travel),
    period: Number(p.period),
    phase: Number(p.phase ?? 0),
    axis: p.axis ?? 'x',
  }));

  const springPads = (plan.springPads ?? []).map((s) => ({
    x: Math.round(s.x),
    y: Math.round(s.y),
    w: Math.round(s.width),
    launch: Math.round(s.launchSpeed),
  }));

  const hazards = (plan.hazards ?? []).map((h) => ({
    x: Math.round(h.x),
    y: Math.round(h.y),
    w: Math.round(h.w),
    h: Math.round(h.h),
  }));

  const checkpoints = (plan.checkpoints ?? []).map((c, idx) => ({
    id: c.id ?? `cp-${idx + 1}`,
    x: Math.round(c.x),
    y: Math.round(c.y),
  }));

  const enemies = (plan.enemies ?? []).map((e) => {
    const bossDef = e.bossId ? levelsMod.BOSS_DEFINITIONS[e.bossId] : null;
    return {
      kind: e.kind,
      x: Math.round(e.x),
      y: Math.round(e.y),
      left: Math.round(e.left),
      right: Math.round(e.right),
      bossId: e.bossId ?? nilStr(),
      bossName: bossDef?.name,
      bossHp: bossDef?.maxHp,
    };
  });

  const pickups = (plan.pickups ?? [])
    .filter((p) => !p.requiresBossDefeat)
    .map((p) => ({
      kind: p.kind,
      x: Math.round(p.x),
      y: Math.round(p.y),
    }));

  const supplyCrates = crates.map((c) => ({
    id: c.id,
    x: Math.round(c.x),
    y: Math.round(c.floor),
    reward: c.reward,
  }));

  groundExport[lv] = {
    level: lv,
    mode: 'ground',
    chapter: plan.chapter,
    title: plan.title,
    sweepTitle: CHAPTER_SWEEP_TITLES[lv],
    music: LEVEL_MUSIC[lv],
    bg: `assets/bg/level${lv}.jpg`,
    spawnX: Math.round(plan.spawn.x),
    spawnY: Math.round(plan.spawn.y),
    endX: Math.round(plan.endX),
    tint: plan.tint,
    platforms,
    movingPlatforms,
    springPads,
    hazards,
    checkpoints,
    enemies,
    pickups,
    supplyCrates,
  };
}

function nilStr() {
  return undefined;
}

// Level 5: Starbreak Run (Orbital Flight Chapter!)
const flightBeacons = (flightMod.FLIGHT_BEACONS ?? []).map((b, i) => ({
  id: i + 1,
  distance: Math.round(b.distance ?? b.x ?? (i + 1) * 800),
  y: Math.round(b.y ?? 240),
}));

const flightCrates = (flightCratesMod.FLIGHT_SUPPLY_PLANS ?? []).map((c) => ({
  id: c.id,
  distance: Math.round(c.distance),
  reward: c.reward,
}));

groundExport[5] = {
  level: 5,
  mode: 'flight',
  chapter: 'CHAPTER 5',
  title: 'Starbreak Run',
  sweepTitle: CHAPTER_SWEEP_TITLES[5],
  music: LEVEL_MUSIC[5],
  bossMusic: BOSS_MUSIC.void_pursuer,
  bg: 'assets/bg/level5.jpg',
  length: Math.round(flightMod.FLIGHT_END ?? 16000),
  beacons: flightBeacons,
  supplyCrates: flightCrates,
};

const levelsLua = `-- Auto-generated from gameplay/platformerLevels.ts & gameplay/flight.ts\nreturn ${toLua({
  bossMusic: BOSS_MUSIC,
  chapters: groundExport,
})}\n`;
fs.writeFileSync(path.join(OUT_DATA_DIR, 'levels.lua'), levelsLua, 'utf8');

// Export all 11 playable campaign heroes
const HERO_COLORS = {
  xgod: [132, 247, 41],
  killer_kai: [56, 189, 248],
  nico: [250, 204, 21],
  barrett: [249, 115, 22],
  zgod: [244, 114, 182],
  ezra: [239, 68, 68],
  elytron: [250, 204, 21],
  teleportation_c: [168, 85, 247],
  shadow_kid: [192, 132, 252],
  turkey_king: [245, 158, 11],
  killer_klause: [239, 68, 68],
};

const HERO_ORDER = [
  'xgod',
  'zgod',
  'killer_kai',
  'nico',
  'barrett',
  'ezra',
  'elytron',
  'teleportation_c',
  'shadow_kid',
  'turkey_king',
  'killer_klause',
];

const heroes = HERO_ORDER.map((id) => {
  const cfg = charsMod.CHARACTER_CONFIGS[id];
  const feel = levelsMod.CHARACTER_FEEL[id] ?? { speed: 1, jump: 1, power: 1 };
  const sig = specialsMod.SIGNATURE_SPECIALS?.[id];
  return {
    id,
    name: cfg.name,
    subtitle: cfg.subtitle,
    rewardName: cfg.rewardName,
    specialName: sig?.name ?? cfg.rewardName,
    color: HERO_COLORS[id] ?? [255, 255, 255],
    speed: feel.speed ?? 1,
    jump: feel.jump ?? 1,
    power: feel.power ?? 1,
    invincible: id === 'zgod',
    startsWithBlaster: id === 'xgod' || id === 'killer_kai' || id === 'killer_klause' || id === 'nico',
    sprite: `assets/heroes/${id}.png`,
    card: `assets/cards/${id}.png`,
  };
});

const heroesLua = `-- Auto-generated from characters.ts & gameplay/platformerLevels.ts\nreturn ${toLua(heroes)}\n`;
fs.writeFileSync(path.join(OUT_DATA_DIR, 'heroes.lua'), heroesLua, 'utf8');

console.log(`Exported ${Object.keys(groundExport).length} chapters and ${heroes.length} heroes to ${OUT_DATA_DIR}`);
