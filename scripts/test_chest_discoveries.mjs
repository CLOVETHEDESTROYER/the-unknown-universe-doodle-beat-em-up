import { build } from "esbuild";
import assert from "node:assert/strict";
const c = await build({
  stdin: {
    contents:
      "export * from './gameplay/chestDiscoveries';export * from './gameplay/levelRewards';export * from './gameplay/workshopCrates';export {DEFAULT_STATS} from './gameplay/appBootstrap';",
    resolveDir: process.cwd()
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false
});
const m = await import(
  "data:text/javascript;base64," + Buffer.from(c.outputFiles[0].text).toString("base64")
);
const w = {
  ...m.emptyWallet(),
  discoveries: Object.fromEntries(m.DISCOVERIES.map((d) => [d.id, 2]))
};
let a = m.redeemDiscovery(w, { id: "collector-ticket", choice: "xgod-dragonlight" });
assert(a.cards.includes("xgod-dragonlight"));
assert.equal(a.discoveries["collector-ticket"], 1);
assert.equal(w.cards.length, 0);
assert.throws(() => m.redeemDiscovery(a, { id: "collector-ticket", choice: "xgod-dragonlight" }));
a = m.redeemDiscovery(a, { id: "supply-ticket", choice: "kai-arm-kit" });
assert.equal(a.inventory["kai-arm-kit"], 1);
assert.equal(a.pending, null, "Winning a kit does not bypass the campaign gate");
a = m.redeemDiscovery(a, { id: "lore-journal", choice: "killer_klause" });
assert.deepEqual(a.journalPages, ["killer_klause"]);
assert.equal(m.restoreDiscoveries(JSON.parse(JSON.stringify(a))).journalPages[0], "killer_klause");
assert.throws(() => m.redeemDiscovery(a, { id: "lore-journal", choice: "killer_klause" }));
for (const id of m.BOOST_IDS) {
  assert.throws(() => m.redeemDiscovery(w, { id, choice: "activate" }));
  const next = {
    ...w,
    pending: {
      stage: "shop",
      campaign: {
        stats: { level: 2, selectedCharacterId: "xgod", equipment: { active: "blaster" } }
      }
    }
  };
  const active = m.redeemDiscovery(next, { id, choice: "activate" });
  assert.deepEqual(active.pending.campaign.stats.chestBoosts, { level: 2, active: [id] });
  assert.equal(active.discoveries[id], 1);
  assert.throws(() => m.redeemDiscovery(active, { id, choice: "activate" }));
  if (id !== "loot-magnet" && id !== "gold-rush")
    for (const hero of ["killer_klause", "turkey_king"]) {
      assert.throws(() =>
        m.redeemDiscovery(
          {
            ...next,
            pending: {
              ...next.pending,
              campaign: { stats: { ...next.pending.campaign.stats, selectedCharacterId: hero } }
            }
          },
          { id, choice: "activate" }
        )
      );
      assert.equal(next.discoveries[id], 2, "Unsupported native weapon keeps its cartridge");
    }
  assert.throws(() =>
    m.redeemDiscovery(
      {
        ...next,
        pending: {
          ...next.pending,
          campaign: { stats: { ...next.pending.campaign.stats, level: 5 } }
        }
      },
      { id, choice: "activate" }
    )
  );
}
const before = {
  level: 2,
  score: 0,
  souls: 0,
  monstersDefeated: 0,
  rewardProgress: { runId: "test", startScore: 0, startGems: 0, startMonsters: 0 },
  chestBoosts: { level: 2, active: ["gold-rush"] }
};
const r = m.levelResult(before, { ...before, score: 200, souls: 2 });
assert.equal(r.bonusGold, 10);
assert.equal(r.earnedGold, 120);
assert.equal(
  m.levelResult(
    { ...before, chestBoosts: { level: 1, active: ["gold-rush"] } },
    { ...before, score: 200, souls: 2 }
  ).bonusGold,
  undefined
);
const clean = m.restoreDiscoveries({
  discoveries: { "collector-ticket": -1, bogus: 2 },
  journalPages: ["bogus"]
});
assert.deepEqual(clean.discoveries, {});
assert.deepEqual(clean.journalPages, []);
for (const id of m.STYLE_IDS) {
  const owned = m.redeemDiscovery(w, { id, choice: "activate" });
  assert(owned.chestStyles[id]);
  assert(owned.enabledChestStyles[id]);
  assert(!m.discoveryAvailable(owned, id));
  const off = m.redeemDiscovery(owned, { id, choice: "", toggle: true });
  assert.equal(off.enabledChestStyles[id], false);
  assert(off.chestStyles[id]);
  assert(m.restoreDiscoveries(JSON.parse(JSON.stringify(off))).chestStyles[id]);
}
// Banked Gold Rush must survive activating the next stage's boost and reloading.
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => memory.set(k, v)
};
const earned = {
  ...m.DEFAULT_STATS,
  ...before,
  score: 200,
  souls: 2,
  equipment: { active: "blaster", hits: 3, unlocked: ["blaster"] }
};
const completed = { ...earned, level: 3 };
let banked = m.bankLevelResult(
  { ...w, gold: 50 },
  {
    result: r,
    campaign: {
      version: 1,
      savedAt: Date.now(),
      difficulty: "EASY",
      story: "level2",
      stats: completed
    },
    stage: "shop"
  }
);
assert.equal(m.readWallet(m.DEFAULT_STATS).gold, 170);
banked = m.redeemDiscovery(banked, { id: "quick-reload", choice: "activate" });
localStorage.setItem(m.WALLET_KEY, JSON.stringify(banked));
const recovered = m.readWallet(m.DEFAULT_STATS);
assert.equal(recovered.gold, 170);
assert.deepEqual(recovered.pending.campaign.stats.chestBoosts, {
  level: 3,
  active: ["quick-reload"]
});
assert.equal(m.bankLevelResult(recovered, recovered.pending).gold, 170);
console.log(
  "PASS choice redemptions, lore persistence, campaign-safe supply storage, stage boost activation/gates/expiry, Gold Rush payout."
);
