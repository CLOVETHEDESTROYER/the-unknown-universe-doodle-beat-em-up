import type { LevelPlan, PlatformRect } from "./platformerLevels";
import type { PlatformRoute } from "./platformRoutes";

export interface BridgeChasmCut {
  /** Right edge of the left cliff before expansion. Anything with x > cutX shifts by +delta. */
  cutX: number;
  /** Extra canyon width inserted to bring the chasm to 840px (un-jumpable even with Double-Jump + Air-Dash). */
  delta: number;
}

export const TARGET_BRIDGE_GAP = 840;
export const TARGET_BRIDGE_WIDTH = 860;

/**
 * Deterministic widening cuts for all 12 drawbridge chasms across Levels 1, 2, 3, 4, and 6.
 * Widens every drawbridge gap from ~180–240px to a true 840px canyon so players MUST shoot
 * the overhead winch switch to lower the twin-leaf drawbridge and cross.
 */
export const BRIDGE_CHASM_CUTS: Record<number, BridgeChasmCut[]> = {
  1: [
    { cutX: 3860, delta: 660 },
    { cutX: 7840, delta: 650 },
    { cutX: 9080, delta: 630 }
  ],
  2: [
    { cutX: 7324, delta: 650 },
    { cutX: 8694, delta: 640 }
  ],
  3: [
    { cutX: 1240, delta: 630 },
    { cutX: 3260, delta: 600 },
    { cutX: 6374, delta: 600 }
  ],
  4: [
    { cutX: 2260, delta: 640 },
    { cutX: 6504, delta: 640 }
  ],
  6: [
    { cutX: 1240, delta: 630 },
    { cutX: 3280, delta: 600 }
  ]
};

/** Shifts a pre-expansion world X coordinate past every drawbridge chasm cut strictly to its left. */
export function shiftBridgeX(level: number, x: number): number {
  const cuts = BRIDGE_CHASM_CUTS[level];
  if (!cuts) return x;
  let shifted = x;
  for (const cut of cuts) {
    if (x > cut.cutX) shifted += cut.delta;
  }
  return shifted;
}

export function totalBridgeShift(level: number): number {
  const cuts = BRIDGE_CHASM_CUTS[level];
  if (!cuts) return 0;
  return cuts.reduce((sum, cut) => sum + cut.delta, 0);
}

function shiftHazard(level: number, h: PlatformRect): PlatformRect {
  const cuts = BRIDGE_CHASM_CUTS[level] ?? [];
  const nextX = shiftBridgeX(level, h.x);
  let extraW = 0;
  for (const cut of cuts) {
    // If this hazard spans across a chasm cut, stretch it to cover the widened canyon!
    if (h.x <= cut.cutX + 24 && h.x + h.w > cut.cutX + 24) {
      extraW += cut.delta;
    }
  }
  return { ...h, x: nextX, w: h.w + extraW };
}

function shiftPlatformRoute(level: number, route: PlatformRoute): PlatformRoute {
  const sx = (x: number) => shiftBridgeX(level, x);
  return {
    ...route,
    start: sx(route.start),
    ground: route.ground.map((r) => ({ ...r, x: sx(r.x) })),
    platforms: route.platforms.map((r) => ({ ...r, x: sx(r.x) })),
    crumblingPlatforms: route.crumblingPlatforms.map((r) => ({ ...r, x: sx(r.x) })),
    movingPlatforms: route.movingPlatforms.map((r) => ({ ...r, x: sx(r.x) })),
    springPads: route.springPads.map((r) => ({ ...r, x: sx(r.x) })),
    timedVents: route.timedVents.map((r) => ({ ...r, x: sx(r.x) })),
    conveyors: route.conveyors.map((r) => ({ ...r, x: sx(r.x) })),
    pendulums: route.pendulums.map((r) => ({ ...r, x: sx(r.x) })),
    hazards: route.hazards.map((r) => shiftHazard(level, r)),
    checkpoints: route.checkpoints.map((p) => ({ ...p, x: sx(p.x) })),
    coins: route.coins.map((p) => ({ ...p, x: sx(p.x) }))
  };
}

/** Mutates a LevelPlan in-place so all 12 drawbridge chasms expand to 840px in lockstep. */
export function widenLevelBridgeChasms(level: number, plan: LevelPlan) {
  const cuts = BRIDGE_CHASM_CUTS[level];
  if (!cuts || cuts.length === 0) return;
  const sx = (x: number) => shiftBridgeX(level, x);

  plan.spawn = { ...plan.spawn, x: sx(plan.spawn.x) };
  plan.checkpoints = plan.checkpoints.map((c) => ({ ...c, x: sx(c.x) }));
  plan.platforms = plan.platforms.map((p) => ({ ...p, x: sx(p.x) }));
  if (plan.movingPlatforms) {
    plan.movingPlatforms = plan.movingPlatforms.map((p) => ({ ...p, x: sx(p.x) }));
  }
  if (plan.springPads) {
    plan.springPads = plan.springPads.map((p) => ({ ...p, x: sx(p.x) }));
  }
  if (plan.crumblingPlatforms) {
    plan.crumblingPlatforms = plan.crumblingPlatforms.map((p) => ({ ...p, x: sx(p.x) }));
  }
  if (plan.timedVents) {
    plan.timedVents = plan.timedVents.map((v) => ({ ...v, x: sx(v.x) }));
  }
  if (typeof plan.obstacleStart === "number") {
    plan.obstacleStart = sx(plan.obstacleStart);
  }
  if (plan.rooftopRush) {
    plan.rooftopRush = {
      ...plan.rooftopRush,
      stars: plan.rooftopRush.stars.map((s) => ({ ...s, x: sx(s.x) }))
    };
  }
  plan.hazards = plan.hazards.map((h) => shiftHazard(level, h));
  plan.enemies = plan.enemies.map((e) => ({
    ...e,
    x: sx(e.x),
    left: sx(e.left),
    right: sx(e.right)
  }));
  plan.pickups = plan.pickups.map((p) => ({ ...p, x: sx(p.x) }));
  if (plan.platformRoute) {
    plan.platformRoute = shiftPlatformRoute(level, plan.platformRoute);
  }
  plan.endX = sx(plan.endX);
}
