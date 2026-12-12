import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { preview } from 'vite';

const output = 'output/fighter-stage-effects';
await fs.mkdir(output, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];

async function ready(p1, options, fight, { p2 = 'killer_kai', arena = 'Rooftop Dojo' } = {}) {
  const page = await browser.newPage(options);
  try {
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.url());
    });
    await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
    await page.goto(`${origin}?mode=fighter`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '2P Local VS', exact: true }).click();
    await page.getByRole('button', { name: arena, exact: true }).click();
    if (p1 !== 'xgod') {
      await page.getByTestId(`roster-tile-${p1}`).hover();
      await page.getByTestId(`pick-p1-${p1}`).click();
    }
    if (p2 !== 'killer_kai') {
      await page.getByTestId(`roster-tile-${p2}`).hover();
      await page.getByTestId(`pick-p2-${p2}`).click();
    }
    await page.locator('#fighter-start-match-button').click();
    await page.waitForFunction(() => {
      const match = JSON.parse(window.render_fighter_to_text?.() || '{}');
      return match.modelsLoaded && match.phase === 'fighting';
    });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 150));
    await page.clock.runFor(2800);
    await fight(page);
  } finally {
    await page.close();
  }
}

const topPixels = page => page.evaluate(() => {
  const canvas = document.querySelector('[data-testid="fighter-match-screen"] canvas');
  return canvas.getContext('2d').getImageData(canvas.width / 4, 0, canvas.width / 2, canvas.height * .28).data.join(',');
});

async function screenshot(page, name) {
  const url = await page.locator('[data-testid="fighter-match-screen"] canvas').evaluate(canvas => canvas.toDataURL());
  const image = Buffer.from(url.split(',')[1], 'base64');
  await fs.writeFile(`${output}/${name}.png`, image);
  return image;
}

async function prepare(page, { distance, health, slot = 0, matchPoint = false }) {
  await page.evaluate(({ distance, health, slot, matchPoint }) => {
    const state = window.__fighterMatch;
    state.fighters[0].x = -distance / 2;
    state.fighters[1].x = distance / 2;
    state.fighters[slot].superMeter = 100;
    state.fighters[slot].roundWins = matchPoint ? 1 : 0;
    state.fighters[1 - slot].health = health;
  }, { distance, health, slot, matchPoint });
}

async function attack(page, key, criterion) {
  await page.keyboard.press(key);
  for (let i = 0; i < 60; i++) {
    await page.clock.runFor(17);
    const event = await page.evaluate(({ kind, isSuper }) => window.__fighterMatch.vfxEvents.find(
      event => event.kind === kind && Boolean(event.isSuper) === isSuper,
    ), criterion);
    if (event) return event;
  }
  throw new Error(`Expected ${JSON.stringify(criterion)}. Match state: ${await page.evaluate(() => window.render_fighter_to_text())}`);
}

try {
  const desktop = { viewport: { width: 1280, height: 720 } };
  await ready('xgod', desktop, async page => {
    const before = await topPixels(page);
    await screenshot(page, 'rooftop');
    await page.clock.runFor(1250);
    assert.notEqual(await topPixels(page), before, 'The sky moves with idle fighters');
  });

  const finishes = [
    { id: 'xgod', distance: 1.7, color: '#ff4800', move: 'X-BREAKER BARRAGE' },
    { id: 'killer_kai', distance: 5, color: '#00d8ff', move: 'THUNDERFALL BEAM' },
    { id: 'nico', distance: 4.2, move: 'SONIC HURRICANE', arena: 'Witchwood' },
    { id: 'barrett', distance: 2.05, move: 'LIGHTNING CANNONBALL', slot: 1, arena: 'Witchwood' },
    { id: 'zgod', distance: 1.8, move: 'HOYOKUSEN BARRAGE', arena: 'Witchwood' },
  ];
  for (const { id, distance, color, move, slot = 0, arena } of finishes) {
    await ready(slot ? 'xgod' : id, desktop, async page => {
      await prepare(page, { distance, health: 10, slot, matchPoint: true });
      const impact = await attack(page, slot ? 'KeyI' : 'KeyT', { kind: 'ko', isSuper: true });
      assert.equal(impact.slot, slot);
      if (color) assert.equal(impact.color, color);
      assert.equal(impact.finish.direction, slot ? -1 : 1);
      assert(Number.isFinite(impact.finish.sourceX));
      const status = page.getByTestId('fighter-super-finish');
      await page.clock.runFor(116);
      assert.match(await status.textContent(), new RegExp(move));
      assert.equal(await page.getByRole('button', { name: 'Rematch' }).count(), 0);
      const opening = await screenshot(page, `${id}-opening`);
      await page.clock.runFor(182);
      const burst = await screenshot(page, `${id}-impact`);
      await page.clock.runFor(240);
      await screenshot(page, `${id}-afterglow`);
      assert.equal(await page.evaluate(() => JSON.parse(window.render_fighter_to_text()).superFinish.fighter), id);
      assert(!opening.equals(burst), `${id}: the Super K.O. animation advances`);
      await page.clock.runFor(impact.lifeFrames * 17);
      assert.equal(await status.count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Rematch' }).count(), 1);
      assert.equal(await page.evaluate(() => window.__fighterMatch.vfxEvents.some(event => event.kind === 'ko')), false);
    }, { arena, p2: slot ? id : undefined });
  }

  await ready('xgod', desktop, async page => {
    await prepare(page, { distance: .82, health: 10 });
    const impact = await attack(page, 'KeyF', { kind: 'ko', isSuper: false });
    assert.equal(impact.color, '#facc15');
    assert.equal(impact.finish, undefined);
    await screenshot(page, 'normal-ko');
  });

  await ready('xgod', { ...devices['iPhone 13 landscape'], deviceScaleFactor: 1, reducedMotion: 'reduce' }, async page => {
    const before = await topPixels(page);
    await page.clock.runFor(1250);
    assert.equal(await topPixels(page), before, 'Reduced motion keeps the sky still');
    await prepare(page, { distance: 1.7, health: 1000 });
    await attack(page, 'KeyT', { kind: 'heavy_hit', isSuper: true });
    assert.equal(await page.evaluate(() => window.__fighterMatch.vfxEvents.some(event => event.kind === 'ko')), false);
    await screenshot(page, 'phone-reduced-motion');
  });

  await ready('zgod', { ...devices['iPhone 13 landscape'], deviceScaleFactor: 1, reducedMotion: 'reduce' }, async page => {
    await prepare(page, { distance: 1.8, health: 10 });
    await attack(page, 'KeyT', { kind: 'ko', isSuper: true });
    await page.clock.runFor(285);
    await screenshot(page, 'zgod-reduced-finish');
  }, { arena: 'Witchwood' });

  assert.deepEqual(errors, []);
  console.log('PASS: five Super K.O. sequences on both arenas, both player slots, reduced motion, normal K.O., nonlethal Super, and result reveal.');
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
