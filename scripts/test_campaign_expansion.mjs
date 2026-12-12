import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, devices, webkit } from 'playwright';

const origin = process.env.GAME_TEST_URL || 'http://127.0.0.1:4410';
const out = 'output/campaign-expansion';
await fs.mkdir(out, { recursive: true });
const useTouch = process.env.EXPANSION_TOUCH === '1';
const browser = await (useTouch && process.env.EXPANSION_WEBKIT === '1' ? webkit : chromium).launch();
const page = await browser.newPage(useTouch ? devices['iPad Pro 11 landscape'] : { viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
const read = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const step = ms => page.evaluate(ms => window.advanceTime(ms), ms);
const place = (x, y) => page.evaluate(([x, y]) => window.__unknownPlatformerSetPlayerPosition(x, y), [x, y]);
const originalDistances = { 1: 17635, 2: 16645, 3: 16595, 4: 15500, 6: 16414 };
const originalEnemies = { 1: 27, 2: 19, 3: 17, 4: 13, 6: 16 };

async function press(name, down) {
  if (!useTouch) return page.keyboard[down ? 'down' : 'up'](name === 'right' ? 'ArrowRight' : 'z');
  const control = page.locator(`[data-touch-control="${name}"]`).first();
  const box = await control.boundingBox();
  assert(box, `Missing ${name} control`);
  await control.dispatchEvent(down ? 'pointerdown' : 'pointerup', {
    pointerId: name === 'right' ? 1 : 2, pointerType: 'touch',
    isPrimary: name === 'right', button: 0, buttons: down ? 1 : 0,
    clientX: box.x + box.width / 2, clientY: box.y + box.height / 2,
  });
}

try {
  for (const level of useTouch ? [1] : [1, 2, 3, 4, 6]) {
    const hero = useTouch ? 'killer_klause' : level === 2 ? 'xgod' : 'barrett';
    await page.goto(`${origin}/?autostart=1&deterministic=1&unlockRoster=1&capture=1&level=${level}&character=${hero}${useTouch ? '&code=SantaKisComing' : ''}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => {
      try { return JSON.parse(window.render_game_to_text()).player?.grounded; } catch { return false; }
    }, {}, { timeout: 90000 }).catch(async error => {
      await page.screenshot({ path: `${out}/boot-failure.png` });
      const state = await read().catch(() => null);
      console.log({ errors, mode: state?.mode, failedAssets: state?.failedAssets, url: page.url() });
      throw error;
    });
    await step(0);
    const { spawn, endX, sections, checkpoints, enemies } = await page.evaluate(async level => {
      const { LEVELS } = await import('/gameplay/platformerLevels.ts');
      const { spawn, endX, extraPlatformRoutes, checkpoints, enemies } = LEVELS[level];
      return { spawn, endX, sections: extraPlatformRoutes, checkpoints, enemies: enemies.length };
    }, level);
    assert.equal(endX - spawn.x, Math.round(originalDistances[level] * 1.25));
    assert.equal(enemies, originalEnemies[level]);
    assert.equal(sections.length, 3);
    assert.equal(new Set(checkpoints.map(point => point.id)).size, checkpoints.length);
    assert.deepEqual((await read()).failedAssets, []);

    for (const [index, section] of sections.entries()) {
      await place(section.start + 25, section.floor);
      await step(70);
      await press('right', true);
      await step(200);
      await press('jump', true);
      await step(90);
      await press('jump', false);
      await step(260);
      await press('right', false);
      const jumped = await read();
      assert(jumped.player.x > section.start + 100);
      assert(jumped.player.bodyBottom < section.floor - 35, `L${level} section ${index + 1}: platform jump did not gain height`);
      await page.screenshot({ path: `${out}/${hero}-${level}-${index + 1}.png` });

      const gap = section.hazards[0];
      if (gap) {
        await place(gap.x - 100, section.floor);
        await step(100);
        await press('right', true);
        await step(useTouch ? 190 : 225);
        await press('jump', true);
        await step(100);
        await press('jump', false);
        await step(650);
        await press('right', false);
        const crossed = await read();
        assert(crossed.player.x > gap.x + gap.w, `L${level}: failed single jump across the new gap`);
        assert(crossed.player.bodyBottom <= section.floor + 1);
      }
      const checkpoint = section.checkpoints[0];
      await place(checkpoint.x, section.floor);
      await step(250);
      const saved = await read();
      assert.equal(saved.checkpoint.x, checkpoint.x);
      assert(saved.player.grounded);
      if (index === 2 && !useTouch) {
        await page.evaluate(() => window.__unknownPlatformerForceFall());
        await step(2600);
        const respawned = await read();
        assert(Math.abs(respawned.player.x - checkpoint.x) < 5);
        assert(respawned.player.grounded);
      }
    }
    assert.deepEqual(errors, []);
    console.log(`Level ${level}: all three sections passed with ${hero}`);
  }
} finally {
  await browser.close();
}
