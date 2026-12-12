import { build } from "esbuild";
import assert from "node:assert/strict";
const bundle = await build({
  stdin: {
    contents: "export * from './gameplay/runTravel';export * from './gameplay/heroMotion';",
    resolveDir: process.cwd()
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false
});
const { RunTravel, HeroMotion, xgodRunPose } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
for (const hz of [30, 60, 120]) {
  const r = new RunTravel();
  r.sample(0, true, 360, 1000 / hz);
  for (let i = 1; i <= hz; i++) r.sample((i * 360) / hz, true, 360, 1000 / hz);
  assert(Math.abs(r.stride - 360) < 0.001, "Actual distance is independent of render rate");
  const before = r.stride;
  for (let i = 0; i < 20; i++) r.sample(360, true, 360, 1000 / hz);
  assert.equal(r.stride, before, "Requested velocity cannot spin feet at a wall");
  r.sample(5000, true, 360, 1000 / hz);
  assert.equal(r.stride, before, "Teleport distance is excluded");
  r.sample(5005, false, 360, 1000 / hz);
  assert.equal(r.stride, 0);
  r.sample(5010, true, 360, 1000 / hz);
  assert.equal(r.stride, 0, "Landing excludes airborne travel");
  r.sample(5015, true, 0, 1000 / hz);
  assert.equal(r.stride, 0, "A moving carrier does not animate idle legs");
}
for (const unarmed of [false, true]) {
  const cycle = unarmed ? 272 : 216;
  const frames = Array.from({length:cycle}, (_,i)=>xgodRunPose(i,unarmed,false).frame);
  assert.deepEqual([...new Set(frames)], [0,1,2,3,4,5,6,7]);
  assert.equal(xgodRunPose(cycle,unarmed,false).frame,0);
  assert.equal(xgodRunPose(cycle-1,unarmed,true).lift,0);
}
const motion = new HeroMotion();

const s = {
  hero: "killer_klause",
  equipment: "hands",
  arm: false,
  aim: "forward",
  now: 0,
  delta: 16,
  grounded: true,
  vx: 0,
  vy: 0,
  facing: 1,
  crouching: false,
  blocked: false,
  skidding: false,
  firing: false,
  distance: 0
};
motion.select(s);
motion.select({ ...s, now: 100, vx: 360, distance: 72 });
const pose = motion.select({ ...s, now: 200, vx: 360, distance: 18 });
for (let i = 0; i < 5; i++)
  assert.deepEqual(
    motion.select({ ...s, now: 200, vx: 360, distance: 18 }),
    pose,
    "Repeated firing presentation cannot double the ground phase"
  );
const frozen = motion.select({ ...s, now: 300, vx: 360, distance: 0 });
assert.equal(frozen.frame, pose.frame, "No travel means no extra run frame");
console.log(
  "PASS actual travel at 30/60/120 Hz, wall contact, teleport/air/carrier exclusion and repeated firing presentation"
);
