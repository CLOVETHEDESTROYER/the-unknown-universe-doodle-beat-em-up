/**
 * Fast static layout & pacing validator across all 5 ground levels (1, 2, 3, 4, 6).
 * Uses the repo's existing esbuild to load TypeScript gameplay modules cleanly in Node.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs";
import os from "node:os";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmpFile = path.join(os.tmpdir(), `tuu-validate-${process.pid}.mjs`);

const entrySource = `
export { LEVELS } from "./gameplay/platformerLevels";
export { battlefieldPropsForLevel } from "./gameplay/battlefieldLayouts";
export { setPiecesForLevel } from "./gameplay/interactiveSetPieces";
export { captivesForLevel } from "./gameplay/captiveRescues";
export { miniBossForLevel } from "./gameplay/miniBosses";
export { doodleSlugForLevel } from "./gameplay/doodleSlug";
export { encountersForLevel } from "./gameplay/routeEncounters";
`;

await build({
  stdin: { contents: entrySource, resolveDir: ROOT, loader: "ts" },
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: tmpFile,
  plugins: [
    {
      name: "stub-browser-runtime",
      setup(b) {
        b.onResolve({ filter: /^phaser$|^\.\.\/audio\/gameAudio$/ }, (args) => ({
          path: args.path,
          namespace: "stub"
        }));
        b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
          contents: "export default {}; export const playSfx = () => {};",
          loader: "js"
        }));
      }
    }
  ]
});

try {
  const { LEVELS, battlefieldPropsForLevel, setPiecesForLevel, captivesForLevel, miniBossForLevel, doodleSlugForLevel, encountersForLevel } = await import(
    pathToFileURL(tmpFile).href
  );

  const GROUND_LEVELS = [1, 2, 3, 4, 6];
  const errors = [];
  const warnings = [];

  const hasSupportAt = (platforms, x, floorY, tolerance = 6) =>
    platforms.some(
      (p) => x >= p.x - 10 && x <= p.x + p.w + 10 && Math.abs(p.y - floorY) <= tolerance
    );

  for (const lvl of GROUND_LEVELS) {
    const plan = LEVELS[lvl];
    assert(plan, `Missing LevelPlan for L${lvl}`);
    const props = battlefieldPropsForLevel(lvl, plan.endX);
    const setPieces = setPiecesForLevel(lvl, plan.endX);
    const captives = captivesForLevel(lvl);
    const miniBoss = miniBossForLevel(lvl);
    const doodleSlug = doodleSlugForLevel(lvl);
    const encounters = encountersForLevel(lvl, plan.endX);

    if (doodleSlug && !hasSupportAt(plan.platforms, doodleSlug.x, doodleSlug.floor)) {
      errors.push(`L${lvl} doodle slug "${doodleSlug.id}" at (${doodleSlug.x}, floor=${doodleSlug.floor}) has no supporting platform`);
    }

    if (miniBoss) {
      for (const checkX of [miniBoss.minX, miniBoss.x, miniBoss.maxX]) {
        if (!hasSupportAt(plan.platforms, checkX, miniBoss.floor)) {
          errors.push(`L${lvl} mini-boss "${miniBoss.id}" patrol point (${checkX}, floor=${miniBoss.floor}) has no supporting platform`);
        }
      }
    }

    for (const pow of captives) {
      if (!hasSupportAt(plan.platforms, pow.x, pow.floor)) {
        errors.push(`L${lvl} captive "${pow.id}" at (${pow.x}, floor=${pow.floor}) has no supporting platform`);
      }
    }

    for (const prop of props) {
      if (!hasSupportAt(plan.platforms, prop.x, prop.floor)) {
        errors.push(`L${lvl} prop "${prop.id}" (${prop.kind}) at (${prop.x}, floor=${prop.floor}) has no supporting platform`);
      }
    }
    for (const tower of setPieces.towers) {
      if (!hasSupportAt(plan.platforms, tower.x, tower.floor)) {
        errors.push(`L${lvl} watchtower "${tower.id}" at (${tower.x}, floor=${tower.floor}) has no supporting platform`);
      }
    }
    for (const gate of setPieces.blastGates) {
      if (!hasSupportAt(plan.platforms, gate.x, gate.floor)) {
        errors.push(`L${lvl} blast gate "${gate.id}" at (${gate.x}, floor=${gate.floor}) has no supporting platform`);
      }
    }
    for (const b of setPieces.drawbridges) {
      const groundBanks = plan.platforms
        .filter((p) => p.h >= 40 && Math.abs(p.y - b.floor) <= 14)
        .sort((a, c) => a.x - c.x);
      const leftBank = [...groundBanks].reverse().find((p) => p.x + p.w <= b.bridgeX + 24);
      const rightBank = groundBanks.find((p) => p.x >= b.bridgeX + 200);
      if (!leftBank || !rightBank) {
        errors.push(`L${lvl} drawbridge "${b.id}" at x=${b.bridgeX} is missing a cliff abutment`);
        continue;
      }
      const leftEdge = leftBank.x + leftBank.w;
      const rightEdge = rightBank.x;
      const gap = rightEdge - leftEdge;
      if (gap < 800) {
        errors.push(`L${lvl} drawbridge "${b.id}" gap is only ${gap}px (must be >= 800px so it cannot be jumped)`);
      }
      if (b.width < gap) {
        errors.push(`L${lvl} drawbridge "${b.id}" width ${b.width}px is shorter than chasm gap ${gap}px`);
      }
      if (b.bridgeX > leftEdge + 4 || b.bridgeX + b.width < rightEdge - 4) {
        errors.push(
          `L${lvl} drawbridge "${b.id}" span [${b.bridgeX}..${b.bridgeX + b.width}] does not rest on both cliffs [${leftEdge}..${rightEdge}]`
        );
      }
      const bypassPlatforms = plan.platforms.filter(
        (p) => p !== leftBank && p !== rightBank && p.x + p.w > leftEdge + 80 && p.x < rightEdge - 80
      );
      if (bypassPlatforms.length > 0) {
        errors.push(`L${lvl} drawbridge "${b.id}" chasm [${leftEdge}..${rightEdge}] has bypass platform(s): ${JSON.stringify(bypassPlatforms)}`);
      }
      const bypassMoving = (plan.movingPlatforms ?? []).filter(
        (p) => p.x + p.w > leftEdge + 80 && p.x < rightEdge - 80
      );
      if (bypassMoving.length > 0) {
        errors.push(`L${lvl} drawbridge "${b.id}" chasm [${leftEdge}..${rightEdge}] has moving bypass platform(s)`);
      }
    }
    for (const cp of plan.checkpoints) {
      const supported = plan.platforms.some((p) => cp.x >= p.x && cp.x <= p.x + p.w && p.y >= cp.y);
      if (!supported) {
        errors.push(`L${lvl} checkpoint at (${cp.x}, ${cp.y}) is over open air`);
      }
    }
    const strongpoints = encounters.filter((e) => e.kind === "combat" && e.hold);
    for (const sp of strongpoints) {
      const width = sp.exit - sp.entry;
      if (width < 480) {
        errors.push(`L${lvl} strongpoint "${sp.id}" width ${width}px is too cramped (< 480px)`);
      }
    }
    const landmarks = [
      ...setPieces.towers.map((t) => ({ id: t.id, x: t.x })),
      ...setPieces.blastGates.map((g) => ({ id: g.id, x: g.x })),
      ...setPieces.drawbridges.map((b) => ({ id: b.id, x: b.bridgeX }))
    ].sort((a, b) => a.x - b.x);
    for (let i = 1; i < landmarks.length; i++) {
      const gap = landmarks[i].x - landmarks[i - 1].x;
      if (gap < 200) {
        warnings.push(`L${lvl} close landmarks: ${landmarks[i - 1].id} (${landmarks[i - 1].x}) -> ${landmarks[i].id} (${landmarks[i].x}) = ${gap}px`);
      }
    }

    console.log(
      `[validate] L${lvl} "${plan.title}": endX=${plan.endX}, platforms=${plan.platforms.length}, props=${props.length}, towers=${setPieces.towers.length}, gates=${setPieces.blastGates.length}, bridges=${setPieces.drawbridges.length}, trestles=${setPieces.collapsingBridges.length}, captives=${captives.length}, miniBoss=${miniBoss?.name ?? "none"}, strongpoints=${strongpoints.length}`
    );
  }

  if (warnings.length) {
    console.warn("\nSpacing warnings:\n - " + warnings.join("\n - "));
  }
  if (errors.length) {
    console.error("\nValidation FAILED:\n - " + errors.join("\n - "));
    process.exit(1);
  }
  console.log("\nAll 5 ground levels passed layout & pacing validation!");
} finally {
  fs.rmSync(tmpFile, { force: true });
}
