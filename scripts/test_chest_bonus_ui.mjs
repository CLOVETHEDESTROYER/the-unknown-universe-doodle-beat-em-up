import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const out = "output/chest-bonus-expansion";
await fs.mkdir(out, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 4394, strictPort: true },
  logLevel: "error"
});
await server.listen();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 850 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("https://fonts.googleapis.com/**", (r) =>
  r.fulfill({ body: "", contentType: "text/css" })
);
const origin = "http://127.0.0.1:4394",
  key = "unknownUniverse.wallet.v1";
const read = () =>
  page.evaluate(() => {
    try {
      return JSON.parse(window.render_game_to_text());
    } catch {
      return null;
    }
  });
async function wait(fn) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    assert.deepEqual(errors, []);
    let s = await read();
    if (s?.mode === "platforming") {
      await page.evaluate(() => window.advanceTime(25));
      s = await read();
    }
    if (s && fn(s)) return s;
    await page.waitForTimeout(25);
  }
  throw Error("Timeout " + fn + " " + JSON.stringify(await read()));
}
const shot = (n) => page.screenshot({ path: out + "/" + n + ".png" });
let meta, base;
async function seed(w) {
  await page.goto(origin + "/?capture=1&deterministic=1");
  await page.evaluate(
    ({ key, w }) => {
      localStorage.clear();
      localStorage.setItem(key, JSON.stringify(w));
    },
    { key, w }
  );
  await page.reload();
  if (!w.pending) await page.getByLabel("Shop wallet", { exact: true }).click();
  await wait((s) => s.mode === "workshop");
  await page.getByRole("button", { name: /^Your inventory/ }).click();
}
async function redeem(id, choice) {
  const item = meta.defs.find((d) => d.id === id);
  if (choice) await page.getByLabel(item.name + " reward", { exact: true }).selectOption(choice);
  await page.getByRole("button", { name: "Redeem " + item.name, exact: true }).click();
}
function pending(hero = "xgod", mod) {
  const s = {
    ...meta.defaults,
    level: 4,
    score: 900,
    selectedCharacterId: hero,
    equipment: { active: "blaster", hits: 3, unlocked: ["blaster"] },
    rewardProgress: { runId: "bonus-test", startScore: 900, startGems: 0, startMonsters: 0 },
    ...(mod
      ? { chestBoosts: { level: 4, active: ["loot-magnet", "quick-reload", "gold-rush", mod] } }
      : {})
  };
  return {
    stage: "shop",
    purchases: [],
    campaign: { version: 1, savedAt: Date.now(), difficulty: "EASY", story: "level3", stats: s },
    result: {
      receiptId: "bonus-test:3",
      level: 3,
      points: 900,
      totalPoints: 900,
      gems: 0,
      monsters: 0,
      pickupGold: 0,
      clearGold: 100,
      performanceGold: 0,
      earnedGold: 100
    }
  };
}
async function play(hero, mod, keepEnemies = false) {
  const p = pending(hero, mod);
  await seed({
    ...base,
    receipts: ["bonus-test:3"],
    pending: p,
    owned: ["orbit"],
    equipped: { ...base.equipped, buddy: "orbit" },
    chestStyles: Object.fromEntries(meta.styles.map((id) => [id, true])),
    enabledChestStyles: Object.fromEntries(meta.styles.map((id) => [id, true]))
  });
  await page.getByRole("button", { name: /Continue story/ }).click();
  await wait((s) => s.mode === "campaign-story");
  await page.getByRole("button", { name: "Skip story", exact: true }).click();
  await wait((s) => s.mode === "platforming" && s.player?.grounded);
  await page.evaluate((keepEnemies) => {
    if (!keepEnemies) window.__unknownPlatformerSpecialTest({ offsets: [] });
    window.__unknownPlatformerSetPlayerPosition(160, 520);
  }, keepEnemies);
  await wait((s) => s.player.grounded);
}
try {
  await page.goto(origin + "/?capture=1");
  meta = await page.evaluate(async () => {
    const d = await import("/gameplay/chestDiscoveries.ts"),
      w = await import("/gameplay/levelRewards.ts"),
      a = await import("/gameplay/appBootstrap.ts");
    return {
      defs: d.DISCOVERIES,
      styles: d.STYLE_IDS,
      defaults: a.DEFAULT_STATS,
      empty: w.emptyWallet()
    };
  });
  base = {
    ...meta.empty,
    gold: 6000,
    discoveries: Object.fromEntries(meta.defs.map((d) => [d.id, 2]))
  };
  await seed(base);
  await redeem("collector-ticket", "xgod-dragonlight");
  await wait((s) => s.wallet.cards.includes("xgod-dragonlight"));
  await redeem("supply-ticket", "kai-arm-kit");
  await wait((s) => s.wallet.inventory["kai-arm-kit"] === 1);
  await redeem("lore-journal", "killer_klause");
  await wait((s) => s.wallet.journalPages.includes("killer_klause"));
  await shot("choices-journal");
  for (const id of meta.styles) await redeem(id);
  await shot("permanent-styles");
  await page.getByRole("button", { name: "Remove Star Cape", exact: true }).click();
  await redeem("treasure-key");
  let s = await wait((s) => s.wallet.chestChallenge);
  const receipt = s.wallet.chestChallenge.receipt;
  const stars = await page.evaluate(
    async (r) => (await import("/gameplay/chestChallenges.ts")).treasureStars(r),
    s.wallet.chestChallenge
  );
  await page.getByRole("button", { name: `Treasure tile ${stars[0] + 1}`, exact: true }).click();
  await page.reload();
  await page.getByLabel("Shop wallet", { exact: true }).click();
  await wait((s) => s.mode === "workshop");
  await page.getByRole("button", { name: /^Your inventory/ }).click();
  s = await read();
  assert.equal(s.wallet.chestChallenge.receipt, receipt);
  assert.equal(s.wallet.chestChallenge.opened.length, 1);
  for (const i of stars.slice(1))
    await page.getByRole("button", { name: `Treasure tile ${i + 1}`, exact: true }).click();
  await shot("treasure-complete");
  await page.getByRole("button", { name: "Collect challenge reward", exact: true }).click();
  await wait((s) => s.wallet.gold === 6225);
  await redeem("arena-key");
  for (let i = 0; i < 12; i++)
    await page.getByRole("button", { name: "Glowing target", exact: true }).click();
  await shot("arena-complete");
  await page.getByRole("button", { name: "Collect challenge reward", exact: true }).click();
  await wait((s) => s.wallet.gold === 6475);
  for (const mod of ["ricochet-rounds", "piercing-rounds", "chain-lightning"]) {
    await play("xgod", mod);
    s = await wait((s) => s.chestLooks?.cape && s.chestLooks.badge);
    assert(s.chestBoosts.includes(mod));
    await shot(mod + "-cape");
    if (mod === "ricochet-rounds")
      await page.evaluate(() =>
        window.__unknownPlatformerSpecialTest({ offsets: [], wall: true, clearProps: true })
      );
    else
      await page.evaluate(() =>
        window.__unknownPlatformerSpecialTest({
          offsets: [230, 300, 380],
          hp: 30,
          clearProps: true
        })
      );
    await page.keyboard.press("c");
    if (mod === "ricochet-rounds")
      await wait((s) =>
        s.projectiles.some((p) => p.playerShot && p.velocityX < 0 && p.bonusRicochet === 1)
      );
    else await wait((s) => s.enemies.filter((e) => e.kind === "walker" && e.hp < 30).length >= 2);
    await shot(mod + "-effect");
    if (mod === "ricochet-rounds") {
      const before = (await read()).progress.souls;
      await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(850, 385));
      await wait((s) => s.progress.souls > before);
      await shot("magnet-collected");
      await page.keyboard.down("c");
      const shots = (await read()).weapon.shotsFired;
      await page.evaluate(() => window.advanceTime(1000));
      assert((await read()).weapon.shotsFired - shots >= 5, "Quick Reload sustains boosted fire");
      await page.keyboard.up("c");
    }
    await page.keyboard.press("p");
    await wait((s) => s.mode === "paused");
    const frozen = (await read()).chestLooks;
    await page.waitForTimeout(200);
    assert.deepEqual((await read()).chestLooks, frozen);
  }
  await play("killer_klause");
  await wait((s) => s.chestLooks?.elves.every(Boolean));
  await shot("elf-capes");
  await play("zgod", undefined, true);
  await page.evaluate(() => window.__unknownPlatformerBossRulesTest({ state: "recover", hp: 1 }));
  await page.keyboard.down("c");
  await wait((s) => s.chestLooks?.stars > 0);
  await page.keyboard.up("c");
  await shot("victory-starburst");
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/results.json",
    JSON.stringify(
      {
        passed: true,
        choices: true,
        challengeReload: true,
        challengeRewards: true,
        styles: true,
        threeCartridgeEffects: true,
        pause: true,
        victory: true,
        errors
      },
      null,
      2
    )
  );
  console.log(
    "PASS chest bonus UI, challenge recovery, three real cartridge effects and permanent ground cosmetics"
  );
} catch (e) {
  await shot("failure").catch(() => {});
  await fs.writeFile(
    out + "/failure.json",
    JSON.stringify({ error: String(e), state: await read(), errors }, null, 2)
  );
  throw e;
} finally {
  await browser.close();
  await server.close();
}
