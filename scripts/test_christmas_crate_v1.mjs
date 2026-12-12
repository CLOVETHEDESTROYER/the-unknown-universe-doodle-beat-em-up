import { chromium } from 'playwright';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const OUT = 'output/christmas-crate-v1';
await fs.mkdir(OUT, { recursive: true });

const PORT = Number(process.env.GAME_TEST_PORT || 4418);
const server = await createServer({
  server: { host: '127.0.0.1', port: PORT, strictPort: true },
  logLevel: 'error',
});
await server.listen();
const ORIGIN = `http://127.0.0.1:${PORT}`;
const WALLET_KEY = 'unknownUniverse.wallet.v1';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader'],
});

const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().endsWith('favicon.ico')) {
      errors.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.goto(ORIGIN, { waitUntil: 'domcontentloaded' });

  // 1. Deterministic unit verification of Christmas Crate 22-item catalog, 2-item duplicate protection,
  // seasonal cutoff, and Frosty Flurry 30s snow-shield + 60s recharge math!
  const unitReport = await page.evaluate(async () => {
    const crates = await import('/gameplay/workshopCrates.ts');
    const rewardsMod = await import('/gameplay/levelRewards.ts');
    const christmas = await import('/gameplay/christmasEvent.ts');
    const buddyMod = await import('/gameplay/buddyAbilities.ts');
    const discMod = await import('/gameplay/chestDiscoveries.ts');

    const check = (cond, msg) => {
      if (!cond) throw new Error(msg);
    };

    // Verify 28 unique Christmas Crate items, disjoint from standard LOOT
    check(
      crates.CHRISTMAS_LOOT.length === 28,
      `Expected 28 Christmas Crate items, got ${crates.CHRISTMAS_LOOT.length}`,
    );
    const stdIds = new Set(crates.LOOT.map((r) => r.id));
    for (const item of crates.CHRISTMAS_LOOT) {
      check(!stdIds.has(item.id), `Holiday item ${item.id} must not leak into standard crates`);
    }

    // Open 14 Christmas Crates during December (2026-12-10) -> must collect all 28 unique items with ZERO duplicates!
    const decTime = Date.parse('2026-12-10T18:00:00.000Z');
    let state = 133742;
    const rng = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 0x100000000;
    };

    let w = { ...rewardsMod.emptyWallet(), gold: 10000 };
    const collectedIds = [];
    for (let i = 0; i < 14; i++) {
      w = crates.openWorkshopCrate(w, 'christmas', rng, decTime);
      const rev = w.crateReveal;
      check(rev && rev.crate === 'christmas', 'Expected christmas crate reveal');
      check(Array.isArray(rev.rewards) && rev.rewards.length === 2, `Crate #${i + 1} must yield 2 items`);
      check(rev.rewards[0].id !== rev.rewards[1].id, 'Two items in the same crate must never match');
      for (const r of rev.rewards) {
        check(!collectedIds.includes(r.id), `Duplicate item rolled: ${r.id}`);
        collectedIds.push(r.id);
      }
      w = crates.collectCrateReward(w, rev.receipt);
    }
    check(collectedIds.length === 28, `Expected 28 unique items after 14 crates, got ${collectedIds.length}`);
    check(crates.lootPool(w, 'christmas').length === 0, 'Pool must be empty once all 28 items are owned');
    check(Boolean(crates.crateBlock(w, 'christmas', decTime)), 'Exhausted Christmas Crate must block wasted purchase');

    // Verify 25/26 odd-remainder case cleanly grants the 1 final remaining item
    const almostFull = {
      ...w,
      cards: w.cards.filter((id) => id !== 'xgod-sleigh-ride'),
    };
    check(crates.lootPool(almostFull, 'christmas').length === 1, 'Expected exactly 1 item remaining');
    const lastOpen = crates.openWorkshopCrate(almostFull, 'christmas', rng, decTime);
    check(
      lastOpen.crateReveal.reward.id === 'xgod-sleigh-ride' && !lastOpen.crateReveal.rewards,
      'Final 1 remaining item must be granted cleanly without error',
    );

    // Verify post-Christmas cutoff (2026-12-28 > CHRISTMAS_END): crate blocked, but owned items remain!
    christmas.storeChristmasPreview(false);
    const janTime = Date.parse('2026-12-28T12:00:00.000Z');
    const freshWallet = { ...rewardsMod.emptyWallet(), gold: 5000 };
    check(
      Boolean(crates.crateBlock(freshWallet, 'christmas', janTime)),
      'Christmas Crate must be unavailable after Christmas ends',
    );

    // Verify redeeming one-time Yuletide Stocking & Elf Care Package keeps them permanently out of the pool!
    let giftWallet = discMod.redeemDiscovery(w, { id: 'yuletide-stocking', choice: 'activate' });
    giftWallet = discMod.redeemDiscovery(giftWallet, { id: 'north-pole-care-pack', choice: 'activate' });
    giftWallet = discMod.redeemDiscovery(giftWallet, { id: 'holiday-chronicle', choice: 'activate' });
    check(!discMod.discoveryAvailable(giftWallet, 'yuletide-stocking'), 'Redeemed stocking must not re-enter pool');
    check(!discMod.discoveryAvailable(giftWallet, 'north-pole-care-pack'), 'Redeemed care pack must not re-enter pool');
    check(!discMod.discoveryAvailable(giftWallet, 'holiday-chronicle'), 'Redeemed holiday chronicle must not re-enter pool');
    check(giftWallet.journalPages.includes('holiday-north-pole'), 'Holiday chronicle unlocks North Pole journal');
    check(giftWallet.inventory['frost-kit'] === 1 && giftWallet.inventory.life === 1, 'Care package stocks supplies');

    // Verify Frosty Flurry exact 30,000ms snow invincibility + 60,000ms recharge cycle!
    const bs = buddyMod.newBuddyState();
    const dummyWorld = { x: 100, y: 100, targets: [], shots: [], kills: 0, heal: () => 0, repair: () => false, magnet: () => {} };
    check(buddyMod.updateBuddyHelp(bs, 'frosty-flurry', 0, dummyWorld) === true, 'Frosty activates at t=0');
    check(buddyMod.isFrostyShieldActive(bs, 'frosty-flurry', 0) === true, 'Active at t=0');
    check(buddyMod.frostyShieldRemainingMs(bs, 'frosty-flurry', 15_000) === 15_000, '15s left at t=15s');
    check(buddyMod.isFrostyShieldActive(bs, 'frosty-flurry', 29_999) === true, 'Still active at 29.999s');
    check(buddyMod.isFrostyShieldActive(bs, 'frosty-flurry', 30_000) === false, 'Shield ends at 30.000s');
    check(buddyMod.frostyRechargeRemainingMs(bs, 'frosty-flurry', 30_000) === 60_000, '60s recharge starts at t=30s');
    check(buddyMod.updateBuddyHelp(bs, 'frosty-flurry', 89_999, dummyWorld) === false, 'Still recharging at 89.999s');
    check(buddyMod.updateBuddyHelp(bs, 'frosty-flurry', 90_000, dummyWorld) === true, 'Re-activates after 60s recharge at t=90s');
    check(buddyMod.isFrostyShieldActive(bs, 'frosty-flurry', 119_999) === true, 'Second 30s shield active');

    return {
      christmasPoolSize: crates.CHRISTMAS_LOOT.length,
      uniqueCollectedIn14Crates: collectedIds.length,
      frostyShieldMs: buddyMod.FROSTY_SHIELD_MS,
      frostyRechargeMs: buddyMod.FROSTY_RECHARGE_MS,
    };
  });
  console.log('Unit checks PASSED:', JSON.stringify(unitReport));

  const readState = () =>
    page.evaluate(() => {
      try {
        return JSON.parse(window.render_game_to_text());
      } catch {
        return null;
      }
    });

  // 2. Live UI test during Christmas season (2026-12-10): 3 crates on shelf + dual-reward Christmas Crate opening!
  const decContext = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await decContext.addInitScript(() => {
    const base = Date.parse('2026-12-10T18:00:00.000Z');
    const OrigDate = Date;
    const boot = OrigDate.now();
    class MockDate extends OrigDate {
      constructor(...args) {
        super(...(args.length ? args : [base + (OrigDate.now() - boot)]));
      }
      static now() {
        return base + (OrigDate.now() - boot);
      }
    }
    window.Date = MockDate;
  });
  const decPage = await decContext.newPage();
  await decPage.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  decPage.on('pageerror', (err) => errors.push(`decPage error: ${err.message}`));
  decPage.on('response', (res) => {
    if (res.status() >= 400 && !res.url().endsWith('favicon.ico')) {
      errors.push(`${res.status()} ${res.url()}`);
    }
  });

  await decPage.goto(ORIGIN, { waitUntil: 'domcontentloaded' });
  await decPage.evaluate(
    ({ key }) => {
      localStorage.clear();
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          gold: 2500,
          receipts: [],
          pending: null,
          owned: [],
          cards: [],
          equipped: {},
        }),
      );
    },
    { key: WALLET_KEY },
  );
  await decPage.reload({ waitUntil: 'domcontentloaded' });
  await decPage.getByLabel('Shop wallet', { exact: true }).click();
  await decPage.locator('[data-crate-offer="christmas"]').waitFor({ state: 'visible' });
  assert.equal(await decPage.locator('.crate-offer').count(), 3, 'Expected Normal, Legendary, and Christmas crates');

  // Inspect Christmas Crate odds & 28-item pool
  await decPage.getByRole('button', { name: 'Inspect Christmas Crate', exact: true }).click();
  await decPage.locator('.crate-odds summary').click();
  assert.equal(await decPage.locator('.crate-loot-list > li').count(), 28);
  await decPage.screenshot({ path: `${OUT}/01-workshop-three-crates-christmas.png` });
  await decPage.locator('.crate-odds summary').click();

  // Deterministically roll Frosty Flurry + Rooftop Sleigh Run card together in one Christmas Crate!
  await decPage.evaluate(async ({ key }) => {
    const m = await import('/gameplay/workshopCrates.ts');
    const raw = JSON.parse(localStorage.getItem(key));
    const w1 = { ...raw, ...m.restoreCrateCollection(raw), owned: [], cards: [], gold: 2500 };

    const rollFor = (walletState, targetId) => {
      const pool = m.lootPool(walletState, 'christmas');
      const reward = pool.find((e) => e.id === targetId);
      const odds = m.lootOdds(walletState, 'christmas');
      const tier = odds.find((o) => o.rarity === reward.rarity);
      const before = odds.slice(0, odds.indexOf(tier)).reduce((s, t) => s + t.chance, 0);
      const same = pool.filter((i) => i.rarity === reward.rarity);
      return [before + tier.chance * 0.5, (same.indexOf(reward) + 0.5) / same.length];
    };

    const r1 = rollFor(w1, 'frosty-flurry');
    const w2 = { ...w1, owned: ['frosty-flurry'] };
    const r2 = rollFor(w2, 'xgod-rudolph-stopmotion');
    const seq = [...r1, ...r2];
    const orig = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (arr) => {
      if (seq.length) {
        arr[0] = Math.floor(seq.shift() * 0x100000000);
        return arr;
      }
      return orig(arr);
    };
  }, { key: WALLET_KEY });

  await decPage.getByRole('button', { name: 'Open Christmas Crate for 250 Gold', exact: true }).click();
  await decPage.getByRole('button', { name: 'Skip animation', exact: true }).click();
  await decPage.locator('[data-testid="dual-crate-rewards"]').waitFor({ state: 'visible' });
  assert.equal(await decPage.locator('.opening-dual-card').count(), 2);
  await decPage.waitForTimeout(700);
  await decPage.screenshot({ path: `${OUT}/02-christmas-crate-dual-reveal.png` });

  // Collect & view Christmastown Stop-Motion Special in Character Gallery
  await decPage.getByRole('button', { name: 'View in gallery', exact: true }).click();
  await decPage.getByLabel('Series', { exact: true }).selectOption('Holiday Specials');
  assert.equal(await decPage.locator('.collectible-card').count(), 9);
  await decPage.screenshot({ path: `${OUT}/03-holiday-specials-gallery.png` });

  // Open full 1024x1536 Rudolph stop-motion artwork viewer
  await decPage.locator('[data-card-id="xgod-rudolph-stopmotion"]').click();
  const fullImg = decPage.locator('.collectible-viewer > img');
  await fullImg.evaluate((im) => im.decode());
  assert(
    await fullImg.evaluate((im) => im.naturalWidth === 1024 && im.naturalHeight === 1536),
    'Expected 1024x1536 Holiday Specials illustration',
  );
  await decPage.screenshot({ path: `${OUT}/04-xgod-rudolph-stopmotion-full.png` });
  await decPage.keyboard.press('Escape');

  // Equip Frosty Flurry + X-God holiday wardrobe in Your inventory!
  await decPage.evaluate(({ key }) => {
    const cur = JSON.parse(localStorage.getItem(key));
    cur.owned = [...new Set([...cur.owned, 'frosty-flurry', 'santa-cap', 'frost-visors', 'jingle-boots', 'peppermint-ink', 'sleighbell-trail'])];
    cur.equipped = {
      ...cur.equipped,
      buddy: 'frosty-flurry',
      head: 'santa-cap',
      face: 'frost-visors',
      outfit: 'jingle-boots',
      ink: 'peppermint-ink',
      trail: 'sleighbell-trail',
    };
    localStorage.setItem(key, JSON.stringify(cur));
  }, { key: WALLET_KEY });
  await decPage.reload({ waitUntil: 'domcontentloaded' });
  await decPage.getByLabel('Shop wallet', { exact: true }).click();
  await decPage.getByRole('button', { name: /^Your inventory/ }).click();
  await decPage.getByRole('button', { name: 'Preview Frosty Flurry', exact: true }).click();
  await decPage.locator('[data-shop-art="frosty-flurry"][data-ready="true"]').waitFor({ state: 'visible' });
  await decPage.getByRole('button', { name: 'Snow shield', exact: true }).click();
  await decPage.waitForTimeout(200);
  await decPage.screenshot({ path: `${OUT}/05-frosty-flurry-inventory-preview.png` });

  // Launch Level 1 with Frosty Flurry & holiday wardrobe equipped to verify live 30s snowstorm invincibility!
  await decPage.goto(`${ORIGIN}/?autostart=1&capture=1&unlockRoster=1&character=xgod&level=1`, {
    waitUntil: 'domcontentloaded',
  });
  let gameState = null;
  const deadline = Date.now() + 50_000;
  while (Date.now() < deadline) {
    gameState = await decPage.evaluate(() => {
      try {
        return JSON.parse(window.render_game_to_text());
      } catch {
        return null;
      }
    });
    if (
      gameState &&
      gameState.mode === 'platforming' &&
      gameState.player?.grounded &&
      gameState.workshopCombat?.buddy === 'frosty-flurry' &&
      gameState.workshopCombat?.snowShieldActive
    ) {
      break;
    }
    await decPage.waitForTimeout(150);
  }
  assert(
    gameState && gameState.workshopCombat?.buddy === 'frosty-flurry' && gameState.workshopCombat?.snowShieldActive === true,
    `Expected Frosty Flurry 30s snow shield active in live stage, got state=${JSON.stringify(gameState)} errors=${JSON.stringify(errors)}`,
  );
  assert(
    gameState.workshopCombat.snowShieldRemainingMs > 20_000 && gameState.workshopCombat.snowShieldRemainingMs <= 30_000,
    `Expected ~30s snow shield remaining, got ${gameState.workshopCombat.snowShieldRemainingMs}`,
  );
  // Advance right toward first enemies while shielded and verify health stays 100!
  await decPage.keyboard.down('ArrowRight');
  await decPage.waitForTimeout(900);
  await decPage.keyboard.up('ArrowRight');
  const postMoveState = await decPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(postMoveState.player.health, 100, 'Hero must remain at 100 HP inside Frosty Flurry snowstorm');
  await decPage.screenshot({ path: `${OUT}/06-live-stage-frosty-snow-invincibility.png` });

  // 2b. Verify all 4 zero-sprite Holiday Combat Upgrades in live gameplay:
  // Snowball Rounds + Icicle Shatter + Ornament Cluster Bombs + Snowglobe Barrier!
  await decPage.evaluate(({ key }) => {
    const cur = JSON.parse(localStorage.getItem(key));
    cur.owned = [
      ...new Set([
        ...cur.owned,
        'snowball-rounds',
        'ornament-grenades',
        'icicle-shatter',
        'snowglobe-barrier',
      ]),
    ];
    cur.equipped = {
      ...cur.equipped,
      buddy: 'classic',
      ink: 'snowball-rounds',
      grenade: 'ornament-grenades',
      ammoMod: 'icicle-shatter',
      shieldMod: 'snowglobe-barrier',
    };
    localStorage.setItem(key, JSON.stringify(cur));
  }, { key: WALLET_KEY });

  await decPage.goto(`${ORIGIN}/?autostart=1&capture=1&unlockRoster=1&character=xgod&level=1`, {
    waitUntil: 'domcontentloaded',
  });
  let combatState = null;
  const combatDeadline = Date.now() + 45_000;
  while (Date.now() < combatDeadline) {
    combatState = await decPage.evaluate(() => {
      try {
        return JSON.parse(window.render_game_to_text());
      } catch {
        return null;
      }
    });
    if (
      combatState &&
      combatState.mode === 'platforming' &&
      combatState.player?.grounded &&
      combatState.workshopCombat?.ammoMod === 'icicle-shatter'
    ) {
      break;
    }
    await decPage.waitForTimeout(120);
  }
  assert(combatState && combatState.workshopCombat?.ammoMod === 'icicle-shatter', 'Expected holiday combat loadout');

  // Equip blaster, spawn a durable test walker ahead (outside close-slash range), and fire Snowball Rounds + Icicle Shatter!
  await decPage.evaluate(() => {
    window.__unknownPlatformerSetLoadoutForTest('blaster');
    window.__unknownPlatformerEnemyTest('walker', 18);
    window.__unknownPlatformerSetPlayerPosition(110, 480);
  });
  await decPage.waitForTimeout(120);
  await decPage.keyboard.press('KeyC');
  await decPage.waitForTimeout(90);
  await decPage.screenshot({ path: `${OUT}/08-snowball-rounds-and-icicle-shatter.png` });
  await decPage.waitForTimeout(380);
  const afterShotState = await decPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert(
    afterShotState.combatEffects?.snowballFrames > 0,
    `Expected Snowball Rounds frames rendered, got ${JSON.stringify(afterShotState.combatEffects)}`,
  );
  assert(
    afterShotState.workshopCombat?.icicleSplinters >= 1,
    `Expected Icicle Shatter splinter on enemy hit, got ${JSON.stringify(afterShotState.workshopCombat)}`,
  );

  // Throw an Ornament Cluster Grenade (KeyG) at the walker!
  await decPage.evaluate(() => window.__unknownPlatformerSetPlayerPosition(210, 480));
  await decPage.waitForTimeout(60);
  await decPage.keyboard.press('KeyG');
  await decPage.waitForTimeout(1600);
  const afterBombState = await decPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert(
    afterBombState.battlefield?.ornamentClustersTriggered >= 1,
    `Expected Ornament Cluster Bomb detonation, got ${JSON.stringify(afterBombState.battlefield)}`,
  );
  await decPage.screenshot({ path: `${OUT}/09-ornament-cluster-grenade.png` });

  // Activate Ink Shield and trigger Snowglobe Barrier shatter against nearby walker!
  await decPage.evaluate(() => {
    window.__unknownPlatformerEnemyTest('walker', 20);
    window.__unknownPlatformerSetPlayerPosition(200, 480);
    window.__unknownPlatformerSetLoadoutForTest('shield');
  });
  await decPage.waitForTimeout(100);
  const preBreak = await decPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(preBreak.powerups.inkShieldReady, true, 'Expected Ink Shield active before test hit');
  await decPage.evaluate(() => window.__unknownPlatformerDamagePlayer(12));
  await decPage.waitForTimeout(140);
  const postBreak = await decPage.evaluate(() => JSON.parse(window.render_game_to_text()));
  assert.equal(postBreak.powerups.inkShieldReady, false, 'Expected Snowglobe Barrier consumed on hit');
  assert.equal(postBreak.player.health, preBreak.player.health, 'Expected Snowglobe Barrier to absorb the hit');
  assert(
    postBreak.workshopCombat?.snowglobeShatters >= 1,
    `Expected Snowglobe Barrier shatter wave, got ${JSON.stringify(postBreak.workshopCombat)}`,
  );
  assert(
    postBreak.enemies.some((e) => e.frozenRemainingMs > 1000),
    `Expected nearby walker frozen by Snowglobe Barrier shatter, got ${JSON.stringify(postBreak.enemies)}`,
  );
  await decPage.screenshot({ path: `${OUT}/10-snowglobe-barrier-shatter.png` });

  // Restore Frosty Flurry in saved wallet for post-season persistence check!
  await decPage.evaluate(({ key }) => {
    const cur = JSON.parse(localStorage.getItem(key));
    cur.equipped = { ...cur.equipped, buddy: 'frosty-flurry' };
    localStorage.setItem(key, JSON.stringify(cur));
  }, { key: WALLET_KEY });

  const savedHolidayWallet = await decPage.evaluate((k) => localStorage.getItem(k), WALLET_KEY);
  await decContext.close();

  // 3. Verify Post-Christmas Season (2026-12-28): Christmas Crate is GONE, but collected items & cards stay forever!
  const janContext = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await janContext.addInitScript(
    ({ key, saved }) => {
      const base = Date.parse('2026-12-28T18:00:00.000Z');
      const OrigDate = Date;
      const boot = OrigDate.now();
      class MockDate extends OrigDate {
        constructor(...args) {
          super(...(args.length ? args : [base + (OrigDate.now() - boot)]));
        }
        static now() {
          return base + (OrigDate.now() - boot);
        }
      }
      window.Date = MockDate;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, saved);
      }
    },
    { key: WALLET_KEY, saved: savedHolidayWallet },
  );
  const janPage = await janContext.newPage();
  await janPage.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  janPage.on('pageerror', (err) => errors.push(`janPage error: ${err.message}`));

  await janPage.goto(ORIGIN, { waitUntil: 'domcontentloaded' });
  await janPage.getByLabel('Shop wallet', { exact: true }).click();
  await janPage.locator('[data-crate-offer="normal"]').waitFor({ state: 'visible' });
  assert.equal(await janPage.locator('.crate-offer').count(), 2, 'Christmas Crate must disappear after Dec 26');
  assert.equal(await janPage.locator('[data-crate-offer="christmas"]').count(), 0);
  // Frosty Flurry remains owned & selected in BuddyPicker!
  assert.equal(
    await janPage.getByRole('button', { name: 'Choose Frosty Flurry', exact: true }).getAttribute('aria-pressed'),
    'true',
  );
  await janPage.screenshot({ path: `${OUT}/07-post-season-crate-gone-items-kept.png` });

  // Collected Holiday Specials card remains permanently in Character Gallery!
  await janPage.getByRole('button', { name: /^Character gallery/ }).click();
  await janPage.getByLabel('Series', { exact: true }).selectOption('Holiday Specials');
  assert.equal(await janPage.locator('.collectible-card.is-owned').count(), 1, 'Owned Holiday Specials card stays forever');
  await janContext.close();
  await page.close();

  assert.deepEqual(errors, [], `Runtime/asset errors: ${errors.join('; ')}`);
  console.log('ALL CHRISTMAS CRATE & FROSTY FLURRY CHECKS PASSED!');
} finally {
  await browser.close();
  await server.close();
}
