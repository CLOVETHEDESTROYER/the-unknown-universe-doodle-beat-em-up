import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const output = 'output/doodle-slug-pilot-visibility';
await fs.mkdir(output, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: Number(process.env.GAME_TEST_PORT ?? 4398), strictPort: true }, logLevel: 'error' });
await server.listen();
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch({ headless: true });
const errors = [], results = [];
const cases = process.env.SLUG_CASES ? JSON.parse(process.env.SLUG_CASES) : [[2, 'xgod'], [1, 'xgod'], [3, 'xgod'], [4, 'xgod'], [6, 'xgod'], [2, 'zgod'], [2, 'killer_kai'], [2, 'killer_klause']];
try {
  for (const [level, hero] of cases) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => errors.push(`${level}/${hero}: ${error.message}`));
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
    await page.goto(`${origin}?autostart=1&level=${level}&character=${hero}&unlockRoster=1&capture=1&deterministic=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      try { const s = JSON.parse(window.render_game_to_text()); return s.mode === 'platforming' && s.player?.grounded && s.doodleSlug; } catch { return false; }
    }, undefined, { timeout: 60000 });
    const read = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
    const initial = await read();
    assert.deepEqual(initial.failedAssets, []);
    await page.evaluate(({ x, floor }) => window.__unknownPlatformerSetPlayerPosition(x, floor), initial.doodleSlug);
    const samples = [];
    const step = async (frames = 1) => samples.push(...await page.evaluate(async frames => {
      const samples = [];
      for (let i = 0; i < frames; i++) {
        await window.advanceTime(1000 / 60);
        const s = JSON.parse(window.render_game_to_text());
        samples.push({ piloted: s.doodleSlug.piloted, visible: s.player.visible, texture: s.movement.heroMobility?.texture, jumps: s.movement.heroMobility?.doubleJumps, bombs: s.movement.heroMobility?.bombs, bottom: s.player.bodyBottom, x: s.player.x });
      }
      return samples;
    }, frames));
    await step(3);
    if (level === 2 && hero === 'xgod') {
      // Boarding must also cancel an on-foot double-jump pose already in progress.
      await page.keyboard.down('KeyZ'); await step(2); await page.keyboard.up('KeyZ'); await step(1);
      await page.keyboard.down('KeyZ'); await step(2); await page.keyboard.up('KeyZ');
      assert((await read()).movement.heroMobility.texture, 'Pre-boarding double-jump pose should be visible');
    }
    await page.keyboard.down('KeyE'); await step(2); await page.keyboard.up('KeyE');
    assert((await read()).doodleSlug.piloted, `Could not board level ${level} as ${hero}`);
    const mounted = await read();
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('KeyZ'); await step(7); await page.keyboard.up('KeyZ'); await step(2);
    await page.keyboard.down('KeyZ'); await step(7); await page.keyboard.up('KeyZ'); await step(2);
    await page.keyboard.down('ArrowDown'); await step(3); await page.keyboard.up('ArrowDown');
    await step(30); await page.keyboard.up('ArrowRight');
    const afterJump = await read();
    await page.screenshot({ path: `${output}/level-${level}-${hero}-mounted.png` });
    const leaked = samples.filter(s => s.piloted && (s.visible || s.texture));
    assert.equal(leaked.length, 0, `Hero leaked out of tank on level ${level}/${hero}: ${JSON.stringify(leaked.slice(0, 4))}`);
    assert.equal(afterJump.movement.heroMobility?.doubleJumps, mounted.movement.heroMobility?.doubleJumps, 'Mounted jump must not spend a hero double jump');
    assert.equal(afterJump.movement.heroMobility?.bombs, mounted.movement.heroMobility?.bombs, 'Mounted down input must not trigger a hero slam');
    assert(samples.some(s => s.piloted && s.bottom < mounted.player.bodyBottom - 15), 'Tank should still jump');
    assert(afterJump.player.x > mounted.player.x + 25, 'Tank should still drive');
    await page.keyboard.down('Space'); await step(12); await page.keyboard.up('Space');
    await page.keyboard.down('KeyG'); await step(2); await page.keyboard.up('KeyG'); await step(8);
    const armed = await read();
    assert(armed.doodleSlug.vulcanShots > mounted.doodleSlug.vulcanShots, 'Tank vulcan should fire');
    assert(armed.doodleSlug.mortarsFired > mounted.doodleSlug.mortarsFired, 'Tank mortar should fire');
    assert(!samples.some(s => s.piloted && (s.visible || s.texture)), 'Hero must also stay hidden during tank weapon fire');
    await page.keyboard.down('ShiftLeft'); await step(2); await page.keyboard.up('ShiftLeft');
    const ejected = await read();
    assert(ejected.doodleSlug.ejected && !ejected.doodleSlug.piloted && ejected.player.visible, 'Eject should restore the hero');
    await step(8);
    await page.keyboard.down('KeyZ'); await step(3); await page.keyboard.up('KeyZ');
    const onFoot = await read();
    assert(onFoot.movement.heroMobility.doubleJumps > mounted.movement.heroMobility.doubleJumps, 'Hero double jump should work again after eject');
    assert.deepEqual(errors, []);
    results.push({ level, hero, framesChecked: samples.filter(s => s.piloted).length, vulcanShots: armed.doodleSlug.vulcanShots, mortars: armed.doodleSlug.mortarsFired, restoredDoubleJump: onFoot.movement.heroMobility.doubleJumps });
    await page.close();
  }
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2));
  console.log(`PASS: ${results.length} tank/hero cases; mounted jump visibility, drive/fire/mortar, eject and restored on-foot double jump.`);
} finally { await browser.close(); await server.close(); }
