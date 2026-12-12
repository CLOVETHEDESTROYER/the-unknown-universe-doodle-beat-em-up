import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium, devices } from 'playwright';
import { preview } from 'vite';

const bundle = await build({ entryPoints: ['gameplay/fighter/fighterEngine.ts'], bundle: true, write: false, format: 'esm' });
const { createMatchState, stepMatchFrame, EMPTY_INPUT } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
);
const fighters = ['xgod', 'killer_kai', 'nico', 'barrett', 'zgod'];
const solutions = {
  xgod: tick => tick < 12 ? { right: true } : tick === 17 ? { lp: true } : tick === 30 ? { up: true, special: true } : {},
  killer_kai: tick => tick === 30 ? { special: true } : {},
  nico: tick => tick === 81 ? { up: true, special: true } : {},
  barrett: tick => tick === 90 ? { down: true, hk: true } : {},
  zgod: tick => tick === 30 ? { hk: true } : {},
};
function simulate(fighter, id, inputs, frames = 330) {
  const state = createMatchState(fighter, 'killer_kai', 'practice', { challenge: id });
  for (let tick = 1; tick <= frames && state.challenge.result === 'active'; tick++) {
    stepMatchFrame(state, { ...EMPTY_INPUT, ...inputs(tick) });
  }
  return state;
}

for (const fighter of fighters) {
  assert.equal(simulate(fighter, 'specialty', solutions[fighter]).challenge.result, 'cleared', fighter);
  assert.equal(simulate(fighter, 'anti_air', tick => tick === 81 ? { up: true, special: true } : {}).challenge.result, 'cleared', fighter);
  assert.equal(simulate(fighter, 'punish', tick => tick < 108 ? { left: true } : tick === 108 ? { lp: true } : {}).challenge.result, 'cleared', fighter);
}
assert.equal(simulate('barrett', 'specialty', () => ({})).challenge.result, 'missed');
assert.equal(simulate('xgod', 'specialty', () => ({}), 910).challenge.result, 'missed');
assert.equal(simulate('xgod', 'punish', tick => tick === 76 ? { lp: true } : {}).challenge.result, 'missed');
const roster = fighters.map(id => createMatchState(id, 'xgod').fighters[0].def);
assert.equal(roster.reduce((a, b) => a.stats.dashSpeed > b.stats.dashSpeed ? a : b).id, 'xgod');
assert.equal(roster.reduce((a, b) => a.stats.walkForwardSpeed > b.stats.walkForwardSpeed ? a : b).id, 'zgod');
assert.equal(roster.reduce((a, b) => a.stats.maxHealth > b.stats.maxHealth ? a : b).id, 'barrett');
assert(roster[1].moves.fireball.projectile.speed > roster[2].moves.fireball.projectile.speed);
assert(roster[1].moves.fireball.totalFrames > roster[2].moves.fireball.totalFrames);
assert(roster[2].moves.uppercut.hitbox.width > roster[1].moves.uppercut.hitbox.width);

const output = 'output/fighter-witchwood';
await fs.mkdir(output, { recursive: true });
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];
async function open(options) {
  const page = await browser.newPage(options);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.url());
  });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
  await page.goto(`${origin}?mode=fighter`, { waitUntil: 'domcontentloaded' });
  return page;
}
const read = page => page.evaluate(() => JSON.parse(window.render_fighter_to_text()));
const atmosphere = page => page.evaluate(() => {
  const canvas = document.querySelector('[data-testid="fighter-match-screen"] canvas');
  const pixels = canvas.getContext('2d').getImageData(canvas.width * .3, canvas.height * .34, canvas.width * .4, canvas.height * .16);
  return pixels.data.reduce((hash, value) => (Math.imul(31, hash) + value) | 0, 0);
});

try {
  const desktop = await open({ viewport: { width: 1280, height: 720 } });
  await desktop.getByRole('button', { name: 'Practice', exact: true }).click();
  await desktop.getByRole('button', { name: 'Witchwood', exact: true }).click();
  assert.equal(await desktop.getByRole('button', { name: 'Witchwood', exact: true }).getAttribute('aria-pressed'), 'true');
  await desktop.getByTestId('roster-tile-killer_kai').hover();
  await desktop.getByTestId('pick-p1-killer_kai').click();
  const request = desktop.waitForResponse(response => response.url().endsWith('/fighters/stage-witchwood.webp'));
  await desktop.locator('#fighter-start-match-button').click();
  assert((await request).ok());
  await desktop.waitForFunction(() => JSON.parse(window.render_fighter_to_text?.() || '{}').modelsLoaded);
  assert.equal((await read(desktop)).arena, 'witchwood');
  const before = await atmosphere(desktop);
  await desktop.waitForTimeout(850);
  assert.notEqual(await atmosphere(desktop), before, 'Witchwood moves behind the idle fighters');
  await desktop.screenshot({ path: `${output}/witchwood-practice.jpg` });

  const selector = desktop.getByRole('combobox', { name: 'Practice challenge' });
  await selector.selectOption('specialty');
  const result = desktop.getByTestId('practice-challenge-result');
  await result.waitFor();
  await desktop.waitForFunction(() => JSON.parse(window.render_fighter_to_text()).modelsLoaded);
  await desktop.keyboard.press('KeyR', { delay: 65 });
  try {
    await result.and(desktop.locator('[data-result="cleared"]')).waitFor({ timeout: 8000 });
  } catch (error) {
    throw new Error(`Plasma drill failed: ${JSON.stringify(await read(desktop))}`, { cause: error });
  }
  await desktop.screenshot({ path: `${output}/plasma-drill-cleared.jpg` });
  await desktop.getByRole('button', { name: 'Retry Drill' }).click();
  assert.equal(await result.getAttribute('data-result'), 'active');
  await selector.selectOption('');
  await result.waitFor({ state: 'hidden' });
  assert(await desktop.getByTestId('practice-dummy-toggle').isEnabled());
  assert.equal((await read(desktop)).arena, 'witchwood');
  await desktop.getByRole('button', { name: 'Select', exact: true }).click();
  await desktop.keyboard.press('KeyV');
  assert.equal(await desktop.getByRole('button', { name: 'Rooftop Dojo' }).getAttribute('aria-pressed'), 'true');
  await desktop.close();

  const phone = await open({ ...devices['iPhone 13 landscape'], deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await phone.getByRole('button', { name: 'Practice', exact: true }).click();
  await phone.getByRole('button', { name: 'Witchwood', exact: true }).click();
  await phone.locator('#fighter-start-match-button').click();
  await phone.waitForFunction(() => JSON.parse(window.render_fighter_to_text?.() || '{}').modelsLoaded);
  await phone.getByRole('group', { name: 'Practice movement' }).waitFor();
  const initialX = (await read(phone)).fighters[0].x;
  const right = await phone.getByRole('button', { name: 'Move right', exact: true }).boundingBox();
  const point = { x: right.x + right.width / 2, y: right.y + right.height / 2 };
  await phone.screenshot({ path: `${output}/witchwood-phone.jpg` });
  assert.equal(await phone.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('aria-label'), point), 'Move right');
  const session = await phone.context().newCDPSession(phone);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await phone.waitForFunction(x => JSON.parse(window.render_fighter_to_text()).fighters[0].x > x + .1, initialX, { timeout: 3500 });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.deepEqual(errors, []);
  console.log('PASS: five signature drills, every anti-air and punish, failure/retry, arena switching, and phone Practice movement.');
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
