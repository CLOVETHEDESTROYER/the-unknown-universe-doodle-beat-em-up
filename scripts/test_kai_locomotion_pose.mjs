import assert from "node:assert/strict";
import { build } from "esbuild";

// Exercise the actual selector without the renderer: a recent shot must not
// replace moving legs or an airborne silhouette with a standing recoil pose.
const compiled = await build({
  entryPoints: ["gameplay/killerKai.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false
});
const { killerKaiPose } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled.outputFiles[0].text).toString("base64")
);
const idle = {
  now: 1000,
  grounded: true,
  velocityX: 0,
  velocityY: 0,
  stride: 0,
  jumpAge: 300,
  landingAge: 999,
  shotAge: 999,
  hurtAge: 999,
  attackAge: 0,
  attacking: false,
  dashing: false,
  skidding: false,
  equipment: "blaster"
};
for (const direction of [-1, 1])
  for (const frame of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const run = { ...idle, velocityX: direction * 350, stride: frame * 30 };
    for (const shotAge of [0, 74, 75, 189])
      assert.deepEqual(
        killerKaiPose({ ...run, shotAge }),
        killerKaiPose(run),
        "Firing preserves each stride pose in both directions"
      );
  }
for (const velocityY of [-300, 0, 300]) {
  const air = { ...idle, grounded: false, velocityX: 350, velocityY };
  assert.deepEqual(
    killerKaiPose({ ...air, shotAge: 0 }),
    killerKaiPose(air),
    "Firing preserves ascent, apex and descent"
  );
}
assert.deepEqual(
  killerKaiPose({ ...idle, shotAge: 0 }),
  { key: "kai_combat", frame: 2 },
  "Standing cannon recoil remains"
);
assert.deepEqual(
  killerKaiPose({ ...idle, shotAge: 100 }),
  { key: "kai_combat", frame: 3 },
  "Standing recoil recovery remains"
);
assert.deepEqual(
  killerKaiPose({ ...idle, velocityX: 350, shotAge: 0, hurtAge: 0 }),
  { key: "kai_reactions", frame: 0 },
  "Damage still takes priority"
);
assert.deepEqual(
  killerKaiPose({
    ...idle,
    velocityX: 350,
    shotAge: 0,
    attacking: true,
    attackAge: 100,
    equipment: "sword"
  }),
  { key: "kai_combat", frame: 13 },
  "Committed sword attack still takes priority"
);
assert.deepEqual(
  killerKaiPose({ ...idle, shotAge: 0, landingAge: 0 }),
  { key: "kai_reactions", frame: 14 },
  "Touchdown compression remains visible"
);
console.log("Kai locomotion/recoil regression passed (72 pose cases).");
