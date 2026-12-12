import type { LevelNumber, LevelPlan, PlatformRect } from './platformerLevels';
import type { PlatformRoute } from './platformRoutes';
import { expandGroundX, groundSections } from './campaignRouteCoordinates';

const sectionNames: Record<LevelNumber, readonly string[]> = {
  1: ['ROOFTOP TERRACES', 'SKYLINE CATWALK', 'CLOCKWORK ROOFS'],
  2: ['CRYPT COURTYARD', 'LANTERN WALK', 'BELL TOWER LANDINGS'],
  3: ['FURNACE WALKWAYS', 'CONVEYOR GALLERY', 'PRESSURE VALVES'],
  4: ['MOONLIT CLEARING', 'CANOPY STEPS', 'THORNWOOD LOOKOUT'],
  6: ['ORBITAL LANDINGS', 'CAUSEWAY LIFTS', 'REGENT LOOKOUT'],
};

// Existing patrols selected outside scripted fights and the tank and bounce lessons.
const movedPatrols: Record<LevelNumber, readonly (number | null)[]> = {
  1: [null, 8130, 13460],
  2: [1240, null, 13320],
  3: [980, null, 12890],
  4: [1660, 9500, null],
  6: [980, null, 12710],
};

function shiftCourse(route: PlatformRoute, x: (x: number) => number): PlatformRoute {
  const shift = <T extends { x: number }>(item: T): T => ({ ...item, x: x(item.x) });
  return {
    ...route, start: x(route.start),
    ground: route.ground.map(shift), platforms: route.platforms.map(shift),
    crumblingPlatforms: route.crumblingPlatforms.map(shift), movingPlatforms: route.movingPlatforms.map(shift),
    springPads: route.springPads.map(shift), timedVents: route.timedVents.map(shift),
    conveyors: route.conveyors.map(shift), pendulums: route.pendulums.map(shift),
    hazards: route.hazards.map(shift), checkpoints: route.checkpoints.map(shift), coins: route.coins.map(shift),
  };
}

export function expandGroundLevel(level: LevelNumber, plan: LevelPlan) {
  const cuts = groundSections(level);
  const x = (point: number) => expandGroundX(level, point);
  const shift = <T extends { x: number }>(item: T): T => ({ ...item, x: x(item.x) });
  const originalPlatforms = plan.platforms;
  const floorAt = (cut: number) => {
    const floor = originalPlatforms.find(p => p.h >= 100 && p.x <= cut && p.x + p.w > cut);
    if (!floor) throw new Error(`Missing floor at level ${level} expansion cut ${cut}`);
    return floor;
  };

  plan.platforms = originalPlatforms.flatMap(platform => {
    // Split only the floor. Elevated ledges remain individual pieces.
    const edges = [platform.x, ...cuts.filter(cut => platform.h >= 100 &&
      cut.x > platform.x && cut.x < platform.x + platform.w).map(cut => cut.x), platform.x + platform.w];
    return edges.slice(0, -1).map((start, index) => ({
      ...platform, x: x(start), w: edges[index + 1] - start,
    }));
  });
  plan.hazards = plan.hazards.map(shift);
  plan.movingPlatforms = plan.movingPlatforms?.map(shift);
  plan.crumblingPlatforms = plan.crumblingPlatforms?.map(shift);
  plan.springPads = plan.springPads?.map(shift);
  plan.timedVents = plan.timedVents?.map(shift);
  plan.pickups = plan.pickups.map(shift);
  plan.checkpoints = plan.checkpoints.map((point, index) => ({ ...shift(point), id: `original-${index}` }));
  if (plan.platformRoute) plan.platformRoute = shiftCourse(plan.platformRoute, x);
  if (plan.rooftopRush) plan.rooftopRush = { ...plan.rooftopRush, stars: plan.rooftopRush.stars.map(shift) };
  if (plan.obstacleStart !== undefined) plan.obstacleStart = x(plan.obstacleStart);
  plan.endX = x(plan.endX);
  const originalEnemies = plan.enemies;
  plan.enemies = originalEnemies.map(enemy => {
    const offset = x(enemy.x) - enemy.x;
    return { ...shift(enemy), left: enemy.left + offset, right: enemy.right + offset };
  });

  plan.extraPlatformRoutes = cuts.map(({ x: cut, length }, index) => {
    const start = expandGroundX(level, cut, false);
    const originalFloor = floorAt(cut);
    const floor = originalFloor.y;
    const groundHeight = originalFloor.h;
    const ledge = (offset: number, rise: number, w: number): PlatformRect =>
      ({ x: start + offset, y: floor - rise, w, h: 32, support: level === 4 ? 'cantilever-left' : 'truss' });

    // Keep the courtyard and tank approaches continuous. Later industrial routes have short jumps.
    const hasGap = (level === 1 && index === 2) || ((level === 3 || level === 6) && index === 2);
    const gapAt = length - 415;
    const gap = 110;
    const ground = hasGap ? [
      { ...originalFloor, x: start, w: gapAt },
      { ...originalFloor, x: start + gapAt + gap, w: length - gapAt - gap },
    ] : [{ ...originalFloor, x: start, w: length }];
    const platforms = [ledge(100, 64, 138), ledge(250, 112, 160), ledge(465, 150, 180)];
    const movingPlatforms: PlatformRoute['movingPlatforms'] = [];
    const crumblingPlatforms: PlatformRoute['crumblingPlatforms'] = [];
    const timedVents: PlatformRoute['timedVents'] = [];
    const conveyors: PlatformRoute['conveyors'] = [];

    if (level === 3 && index < 2) {
      const belt = { ...ledge(465, 150, 180), speed: index === 0 ? 65 : -75 };
      platforms[2] = belt;
      conveyors.push(belt);
    } else if (level === 4 && index > 0) {
      crumblingPlatforms.push({ ...ledge(670, 163, 150), crumbleMs: 1050 });
      platforms.push(ledge(846, 124, 135));
    } else if (index > 0 || level === 6) {
      movingPlatforms.push({ ...ledge(690, 115, 150), travel: 42, period: 4000,
        axis: level === 2 || level === 6 ? 'y' : 'x', phase: .25 });
    }

    if (level === 3 && index > 0) {
      timedVents.push({ x: start + (index === 1 ? 840 : 560), y: floor, w: 62, height: 88, phase: .35 });
    }
    const hazards = hasGap ? [{ x: start + gapAt, y: floor + 35, w: gap, h: 35 }] : [];
    const checkpoint = { x: start + length - 165, y: floor - 65, id: `extension-${index}` };
    const coins = platforms.slice(0, 3).flatMap(p => [p.x + 42, p.x + p.w - 42].map(x => ({ x, y: p.y - 48 })));
    plan.platforms.push(...ground, ...platforms);
    plan.hazards.push(...hazards);
    plan.checkpoints.push(checkpoint);
    plan.pickups.push(...coins.map(point => ({ ...point, kind: 'coin' as const })));
    plan.movingPlatforms = [...(plan.movingPlatforms ?? []), ...movingPlatforms];
    plan.crumblingPlatforms = [...(plan.crumblingPlatforms ?? []), ...crumblingPlatforms];
    plan.timedVents = [...(plan.timedVents ?? []), ...timedVents];

    const patrol = originalEnemies.findIndex(enemy => enemy.x === movedPatrols[level][index]);
    if (patrol >= 0) {
      const center = start + (hasGap ? 390 : index === 1 ? 1020 : 630);
      plan.enemies[patrol] = { ...plan.enemies[patrol], x: center, y: floor - (plan.enemies[patrol].kind === 'alien' ? 140 : 32),
        left: center - 80, right: center + 80 };
    }
    return {
      title: sectionNames[level][index], start, floor, length, groundHeight, ground, platforms, movingPlatforms,
      crumblingPlatforms, timedVents, conveyors, hazards, checkpoints: [checkpoint], coins,
      springPads: [], pendulums: [],
    };
  });
  plan.checkpoints.sort((a, b) => a.x - b.x);
}
