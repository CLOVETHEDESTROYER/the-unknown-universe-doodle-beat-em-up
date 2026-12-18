import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.env.GAME_TEST_URL || 'http://127.0.0.1:3000';
const out = 'output/branching-routes-v2';
await fs.mkdir(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('response', res => {
  if (res.status() >= 400 && !res.url().endsWith('favicon.ico')) errors.push(`${res.status()} ${res.url()}`);
});
await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));

const read = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const step = ms => page.evaluate(ms => window.advanceTime(ms), ms);

const stages = [
  { level: 3, name: 'furnace', entry: 10120, exit: 11650, street: 520 },
  { level: 4, name: 'witchwood', entry: 10310, exit: 11730, street: 520 },
  { level: 6, name: 'dread', entry: 9690, exit: 11200, street: 520 },
];

try {
  for (const s of stages) {
    await page.goto(`${origin}/?autostart=1&capture=1&deterministic=1&unlockRoster=1&character=xgod&level=${s.level}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForFunction(() => {
      try { return JSON.parse(window.render_game_to_text()).player?.grounded; } catch { return false; }
    }, {}, { timeout: 60000 });
    await step(0);

    // 1. Position at Zone 1 street grate and verify high-route + grate entry sign
    await page.evaluate(({ x, y }) => window.__unknownPlatformerSetPlayerPosition(x, y), { x: s.entry, y: s.street });
    await step(120);
    await page.screenshot({ path: `${out}/level-${s.level}-${s.name}-entry.png` });

    // 2. Press ArrowDown to enter underground transit tunnel (y=1200)
    await page.keyboard.down('ArrowDown');
    await step(50);
    await page.keyboard.up('ArrowDown');
    await step(180);
    const inTunnel = await read();
    assert(inTunnel.player.y >= 1100 && inTunnel.player.y <= 1260, `Level ${s.level} should enter underground tunnel at y~1200, got y=${inTunnel.player.y}`);
    assert.deepEqual(inTunnel.failedAssets, [], `Level ${s.level} had failed assets: ${inTunnel.failedAssets}`);

    // Let the rideable transit vehicle enter the station and capture it!
    await step(1200);
    await page.screenshot({ path: `${out}/level-${s.level}-${s.name}-transit.png` });

    // 3. Test exiting from the bottom exit lift (y=1840, x=exit) back to street (y=street)
    await page.evaluate(({ x }) => window.__unknownPlatformerSetPlayerPosition(x, 1840), { x: s.exit });
    await step(140);
    const exited = await read();
    assert(Math.abs(exited.player.bodyBottom - s.street) <= 10, `Level ${s.level} exit lift should return player to street y=${s.street}, got bodyBottom=${exited.player.bodyBottom}`);
    assert(Math.abs(exited.player.x - s.exit) <= 40, `Level ${s.level} exit lift should place player near exit x=${s.exit}, got ${exited.player.x}`);
    console.log(`PASS Level ${s.level} (${s.name}): tunnel entry y=${inTunnel.player.y}, exit y=${exited.player.bodyBottom}`);
  }
  assert.deepEqual(errors, [], `Runtime/asset errors: ${errors.join('; ')}`);
  console.log('ALL BRANCHING ROUTE STAGE CHECKS PASSED!');
} finally {
  await browser.close();
}
