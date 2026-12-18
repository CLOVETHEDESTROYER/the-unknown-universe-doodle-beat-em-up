import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.env.GAME_TEST_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  const read = () =>
    page.evaluate(() => {
      try {
        return JSON.parse(window.render_game_to_text());
      } catch {
        return null;
      }
    });

  await page.goto(`${origin}/?autostart=1&level=1&character=xgod`);
  await page.waitForFunction(
    () => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.mode === "platforming" && s.player?.grounded && s.battlefield;
      } catch {
        return false;
      }
    },
    {},
    { timeout: 60000 }
  );

  const initial = await read();
  assert.deepEqual(initial.failedAssets, [], `Failed assets: ${initial.failedAssets}`);
  assert.equal(initial.seasonalTheme ?? null, null, `Expected Core Biomes default (no seasonal override), got ${initial.seasonalTheme}`);
  assert.equal(initial.battlefield.bombs, 6, "X-God starts with 6 Ink Grenades");
  assert(initial.setPieces.captivesTotal >= 3, `Expected >=3 captive allies in L1, got ${initial.setPieces.captivesTotal}`);
  assert.equal(initial.miniBoss?.id, "l1-iron-dozer", `Expected L1 Iron Dozer mini-boss, got ${JSON.stringify(initial.miniBoss)}`);
  assert.equal(initial.doodleSlug?.id, "l1-doodle-slug", `Expected L1 Doodle Slug mech, got ${JSON.stringify(initial.doodleSlug)}`);
  assert(
    initial.battlefield.barrelsLeft >= 8,
    `Expected >=8 barrels in L1, got ${initial.battlefield.barrelsLeft}`
  );
  assert(
    initial.battlefield.barricadesLeft >= 4,
    `Expected >=4 barricades in L1, got ${initial.battlefield.barricadesLeft}`
  );
  assert(initial.setPieces.bridgesTotal >= 3, "Expected >=3 drawbridges in L1");
  assert(initial.setPieces.hangingCratesTotal >= 4, "Expected >=4 hanging crush-crates in L1");
  assert(
    initial.routeEncounters.length >= 6,
    `Expected >=6 encounters in L1, got ${initial.routeEncounters.length}`
  );

  // 1. Directional aim UP (W + Space) updates aimMode and shoots upward
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(80);
  const aimingUp = await read();
  assert.equal(aimingUp.aimMode, "up", `Expected aimMode=up, got ${aimingUp.aimMode}`);
  await page.keyboard.down("Space");
  await page.waitForTimeout(260);
  await page.keyboard.up("Space");
  await page.keyboard.up("KeyW");
  const afterAimUp = await read();
  assert(afterAimUp.weapon.shotsFired >= 1, "Upward shot fired");

  // 2. Shoot overhead hanging crush-crate switch at x=2135 with W + Space
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(2132, 480));
  await page.waitForTimeout(100);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("Space");
  await page.waitForTimeout(550);
  await page.keyboard.up("Space");
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(550);
  const afterCrush = await read();
  assert(
    afterCrush.setPieces.cratesDropped >= 1,
    `Expected hanging crush-crate drop, got ${JSON.stringify(afterCrush.setPieces)}`
  );

  // 3. Sprint across 6-plank Collapsing Trestle Bridge
  const trestle = initial.setPieces.firstTrestle;
  assert(trestle, `Expected collapsing trestle telemetry, got ${JSON.stringify(initial.setPieces)}`);
  await page.evaluate((t) => window.__unknownPlatformerSetPlayerPosition(t.x - 10, t.y - 2), trestle);
  await page.waitForTimeout(80);
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(
    () => {
      try {
        return JSON.parse(window.render_game_to_text()).setPieces?.planksCollapsed >= 1;
      } catch {
        return false;
      }
    },
    {},
    { timeout: 6000 }
  );
  await page.keyboard.up("ArrowRight");
  const afterTrestle = await read();
  assert(
    afterTrestle.setPieces.planksCollapsed >= 1,
    `Expected collapsing trestle planks to drop, got ${JSON.stringify(afterTrestle.setPieces)}`
  );

  // 4. Ink Grenade throw (G) on clean open street
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(320, 480));
  await page.waitForTimeout(120);
  const beforeBomb = await read();
  await page.keyboard.press("KeyG");
  await page.waitForTimeout(1400);
  const afterBomb = await read();
  assert.equal(
    afterBomb.battlefield.bombs,
    beforeBomb.battlefield.bombs - 1,
    "Bomb count decremented"
  );
  assert.equal(afterBomb.battlefield.grenadesThrown, 1, "Grenade throw recorded");

  // 4b. X-God Ink Dash (Shift) burst movement + invulnerability + counter-shot window
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(300, 480));
  await page.waitForTimeout(100);
  const beforeDash = await read();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ShiftLeft");
  await page.waitForTimeout(260);
  const afterDash = await read();
  assert(
    afterDash.xgodDash && afterDash.xgodDash.dashesUsed >= 1,
    `Expected X-God Ink Dash to trigger, got ${JSON.stringify(afterDash.xgodDash)}`
  );
  assert(
    afterDash.player.x > beforeDash.player.x + 55,
    `Expected Ink Dash forward burst from ${beforeDash.player.x}, got ${afterDash.player.x}`
  );
  assert(
    afterDash.xgodDash.counterWindowMs > 0,
    `Expected post-dash Counter-Shot window, got ${JSON.stringify(afterDash.xgodDash)}`
  );

  // 4c. Rescue Captive Ally #1 at x=1460 via X-God close-quarters auto-slash
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(1395, 480));
  await page.waitForTimeout(80);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await page.waitForTimeout(260);
  const afterRescue = await read();
  assert(
    afterRescue.setPieces.captivesRescued >= 1,
    `Expected captive ally rescue, got ${JSON.stringify(afterRescue.setPieces)}`
  );

  // 4d. Engage & damage Iron Dozer MK-I mid-level War-Machine Mini-Boss
  await page.evaluate((x) => window.__unknownPlatformerSetPlayerPosition(x - 240, 480), initial.miniBoss.x);
  await page.waitForTimeout(120);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(60);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => {
      try {
        const mb = JSON.parse(window.render_game_to_text()).miniBoss;
        return Boolean(mb && mb.engaged && mb.hp < mb.maxHp);
      } catch {
        return false;
      }
    },
    {},
    { timeout: 3000 }
  );
  await page.keyboard.up("Space");
  const afterMiniBossHit = await read();
  assert(
    afterMiniBossHit.miniBoss && afterMiniBossHit.miniBoss.engaged && afterMiniBossHit.miniBoss.hp < afterMiniBossHit.miniBoss.maxHp,
    `Expected Iron Dozer mini-boss engaged and damaged, got ${JSON.stringify(afterMiniBossHit.miniBoss)}`
  );

  // 4e. Board Rideable Doodle Slug Mech right outside Iron Dozer courtyard, fire AP Vulcan + AP Mortar, and Kamikaze Eject!
  const slugX = initial.doodleSlug.x;
  await page.evaluate((x) => window.__unknownPlatformerSetPlayerPosition(x, 480), slugX);
  await page.waitForTimeout(120);
  await page.keyboard.press("KeyE", { delay: 110 });
  await page.waitForFunction(
    () => {
      try {
        return Boolean(JSON.parse(window.render_game_to_text()).doodleSlug?.piloted);
      } catch {
        return false;
      }
    },
    {},
    { timeout: 5000 }
  );
  await page.keyboard.press("ArrowRight");
  await page.keyboard.down("Space");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await page.waitForTimeout(420);
  await page.keyboard.press("KeyG", { delay: 110 });
  await page.waitForTimeout(180);
  await page.screenshot({ path: "output/metal-slug-v1-mech-siege.png" });
  const midSlug = await read();
  assert(midSlug.doodleSlug.vulcanShots >= 1, `Expected Doodle Slug vulcan fire, got ${JSON.stringify(midSlug.doodleSlug)}`);
  assert(midSlug.doodleSlug.mortarsFired >= 1, `Expected Doodle Slug mortar fire, got ${JSON.stringify(midSlug.doodleSlug)}`);
  assert.equal(midSlug.doodleSlug.mortarsLeft, midSlug.doodleSlug.maxMortars - midSlug.doodleSlug.mortarsFired, `Expected finite AP mortar ammo decrement, got ${JSON.stringify(midSlug.doodleSlug)}`);
  await page.keyboard.press("ShiftLeft", { delay: 110 });
  await page.waitForTimeout(240);
  const afterEject = await read();
  assert.equal(afterEject.doodleSlug.ejected, true, `Expected Doodle Slug kamikaze eject, got ${JSON.stringify(afterEject.doodleSlug)}`);

  // 5. Breach Blast Gate #1 (x=2560)
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(2440, 480));
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.down("Space");
  await page.waitForTimeout(950);
  await page.keyboard.up("Space");
  await page.waitForTimeout(220);
  const afterGate = await read();
  assert(
    afterGate.setPieces.gatesBreached >= 1,
    `Expected blast gate breach, got ${JSON.stringify(afterGate.setPieces)}`
  );

  // 6. Shoot explosive ink barrel (x=3320) and chain-blast Watchtower #1 (x=3400)
  await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(3210, 480));
  await page.waitForTimeout(80);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(60);
  await page.keyboard.up("ArrowRight");
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Space", { delay: 60 });
    await page.waitForTimeout(140);
  }
  await page.waitForFunction(
    () => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.battlefield?.barrelsExploded >= 1 && s.setPieces?.towersDestroyed >= 1;
      } catch {
        return false;
      }
    },
    {},
    { timeout: 6000 }
  );
  const afterBarrel = await read();
  assert(
    afterBarrel.battlefield.barrelsExploded >= 1,
    `Expected barrel explosion, got ${JSON.stringify(afterBarrel.battlefield)}`
  );
  assert(
    afterBarrel.setPieces.towersDestroyed >= 1,
    `Expected watchtower collapse, got ${JSON.stringify(afterBarrel.setPieces)}`
  );

  // 6b. Enter L1 Stage Boss Yard and verify BossArenaCombat deploys tactical barrels + lock gate
  const l1Boss = afterBarrel.enemies.find((e) => e.kind === "boss");
  assert(l1Boss, "Expected L1 Stage Boss");
  await page.evaluate((b) => window.__unknownPlatformerSetPlayerPosition(b.x - 240, b.floorY), l1Boss);
  await page.waitForFunction(
    () => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return Boolean(s.bossArenaCombat?.active && s.bossArenaCombat.barrelsActive >= 2);
      } catch {
        return false;
      }
    },
    {},
    { timeout: 6000 }
  );

  // 7. Shoot drawbridge #1 winch switch (x=3970, y=285) from left cliff (x=3800), wait for 860px twin-leaf lock, and sprint across the 840px chasm!
  await page.goto(`${origin}/?autostart=1&level=1&character=xgod`);
  await page.waitForFunction(
    () => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.mode === "platforming" && s.player?.grounded && s.setPieces;
      } catch {
        return false;
      }
    },
    {},
    { timeout: 60000 }
  );
  const bridgeState = await read();
  const bridge = bridgeState.setPieces.firstBridge;
  assert(bridge, `Expected drawbridge telemetry, got ${JSON.stringify(bridgeState.setPieces)}`);
  await page.evaluate((b) => window.__unknownPlatformerSetPlayerPosition(b.bridgeX - 110, b.floor), bridge);
  await page.waitForTimeout(120);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("Space");
  await page.waitForTimeout(240);
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(140);
  await page.keyboard.up("Space");
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(750);
  const afterBridge = await read();
  assert(
    afterBridge.setPieces.bridgesDropped >= 1,
    `Expected drawbridge drop, got ${JSON.stringify(afterBridge.setPieces)}`
  );
  // Now sprint across the locked twin-leaf drawbridge onto the far cliff
  const farCliffX = bridge.bridgeX + bridge.bridgeW + 20;
  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(
    (targetX) => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.player?.x >= targetX && s.player?.y <= 490;
      } catch {
        return false;
      }
    },
    farCliffX,
    { timeout: 10000 }
  );
  await page.keyboard.up("ArrowRight");

  // 8. Verify Levels 2, 3, 4, and 6 boot cleanly with full Metal Slug architecture, set-pieces & strongpoints
  for (const lvl of [2, 3, 4, 6]) {
    await page.goto(`${origin}/?autostart=1&level=${lvl}&character=xgod`);
    await page.waitForFunction(
      () => {
        try {
          const s = JSON.parse(window.render_game_to_text());
          return s.mode === "platforming" && s.player?.grounded && s.battlefield && s.setPieces;
        } catch {
          return false;
        }
      },
      {},
      { timeout: 60000 }
    );
    const s = await read();
    assert.deepEqual(s.failedAssets, [], `L${lvl} failed assets: ${s.failedAssets}`);
    assert(s.battlefield.barrelsLeft >= 5, `L${lvl} barrels`);
    assert(s.battlefield.barricadesLeft >= 3, `L${lvl} barricades`);
    assert(s.setPieces.bridgesTotal >= 2, `L${lvl} drawbridges`);
    assert(s.setPieces.hangingCratesTotal >= 3, `L${lvl} hanging crates`);
    assert(s.setPieces.towersTotal >= 3, `L${lvl} watchtowers`);
    assert(s.setPieces.blastGatesTotal >= 2, `L${lvl} blast gates`);
    assert(s.setPieces.collapsingPlanksTotal >= 6, `L${lvl} collapsing trestle bridge`);
    assert(
      s.routeEncounters.filter((e) => e.kind === "combat").length >= 3,
      `L${lvl} has >=3 combat strongpoints`
    );
  }

  // 9. Verify Level 5 (Flight) boots cleanly with new hand-drawn arcade pop-up & supply pod assets
  await page.goto(`${origin}/?autostart=1&level=5&character=xgod`);
  await page.waitForFunction(
    () => {
      try {
        const s = JSON.parse(window.render_game_to_text());
        return s.engine === "flight" && s.player !== null;
      } catch {
        return false;
      }
    },
    {},
    { timeout: 60000 }
  );
  const l5 = await read();
  assert.deepEqual(l5.failedAssets, [], `L5 failed assets: ${l5.failedAssets}`);

  assert.deepEqual(errors, [], `Page errors: ${errors.join("; ")}`);
  console.log(
    JSON.stringify({
      passed: true,
      l1SetPieces: afterBarrel.setPieces,
      l1BarrelsInitial: initial.battlefield.barrelsLeft,
      l1BarricadesInitial: initial.battlefield.barricadesLeft,
      afterBarrel: afterBarrel.battlefield
    })
  );
} finally {
  await browser.close();
}
