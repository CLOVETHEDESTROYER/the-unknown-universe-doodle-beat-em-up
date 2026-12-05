import { build } from "esbuild";
import assert from "node:assert/strict";
const c = await build({
  stdin: {
    contents:
      "export * from './gameplay/chestChallenges';export * from './gameplay/chestDiscoveries';export * from './gameplay/levelRewards'",
    resolveDir: process.cwd()
  },
  bundle: true,
  format: "esm",
  platform: "node",
  write: false
});
const m = await import(
  "data:text/javascript;base64," + Buffer.from(c.outputFiles[0].text).toString("base64")
);
for (const id of ["arena-key", "treasure-key"]) {
  const w = { ...m.emptyWallet(), discoveries: { [id]: 2 } },
    entered = m.redeemDiscovery(w, { id, choice: "activate" });
  assert.equal(entered.discoveries[id], 1);
  assert.equal(w.discoveries[id], 2);
  assert.throws(() => m.redeemDiscovery(entered, { id, choice: "activate" }));
  assert.throws(() => m.challengeAction(entered, { receipt: "stale", kind: "claim" }));
  let playing = {
    ...entered,
    chestChallenge: m.restoreChallenge(JSON.parse(JSON.stringify(entered.chestChallenge)))
  };
  const stars = m.treasureStars(playing.chestChallenge);
  while (!m.challengeComplete(playing.chestChallenge)) {
    const run = playing.chestChallenge,
      index =
        id === "treasure-key" ? stars.find((i) => !run.opened.includes(i)) : m.arenaTarget(run) % 9;
    playing = m.challengeAction(playing, { receipt: run.receipt, kind: "tile", index });
  }
  const receipt = playing.chestChallenge.receipt,
    paid = m.challengeAction(playing, { receipt, kind: "claim" });
  assert.equal(paid.gold, id === "treasure-key" ? 225 : 250);
  assert.equal(paid.gems, id === "treasure-key" ? 5 : 0);
  assert.equal(paid.chestChallenge, undefined);
  assert.throws(() => m.challengeAction(paid, { receipt, kind: "claim" }));
}
let loss = {
  ...m.emptyWallet(),
  chestChallenge: { receipt: "loss", kind: "arena-key", seed: 2, opened: [], hits: 0, misses: 0 }
};
for (let i = 0; i < 3; i++)
  loss = m.challengeAction(loss, {
    receipt: "loss",
    kind: "tile",
    index: ((m.arenaTarget(loss.chestChallenge) % 9) + 1) % 9
  });
assert.equal(m.challengeAction(loss, { receipt: "loss", kind: "claim" }).gold, 25);
assert.equal(
  m.restoreChallenge({
    kind: "arena-key",
    receipt: "bad",
    seed: 2,
    hits: 99,
    misses: 0,
    opened: []
  }),
  undefined
);
console.log(
  "PASS optional key rooms, persisted progress, correct and missed targets, rewards once, stale receipt and corrupt-state rejection."
);
