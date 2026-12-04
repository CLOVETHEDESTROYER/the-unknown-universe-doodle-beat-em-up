import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const port = Number(process.env.GAME_TEST_PORT ?? 4188);
const url = `http://127.0.0.1:${port}`;
const output = path.resolve('output/fighter-cpu-mode');
fs.mkdirSync(output, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { windowsHide: true, stdio: 'pipe' });
let serverLog = '';
server.stdout.on('data', data => { serverLog += data; });
server.stderr.on('data', data => { serverLog += data; });
let browser;
try {
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try { ready = (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert(ready, serverLog);
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(url)) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
  await page.goto(`${url}/?mode=fighter`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'CPU vs CPU', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'CPU vs CPU', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.locator('[data-testid="roster-tile-zgod"]').hover();
  await page.locator('[data-testid="pick-p1-zgod"]').click();
  await page.locator('[data-testid="roster-tile-xgod"]').hover();
  await page.locator('[data-testid="pick-p2-xgod"]').click();
  await page.screenshot({ path: path.join(output, 'select.png') });
  await page.locator('#fighter-start-match-button').click();
  await page.waitForFunction(() => window.render_fighter_to_text && JSON.parse(window.render_fighter_to_text()).modelsLoaded);
  await page.waitForFunction(() => {
    const match = window.__fighterMatch;
    return match.mode === 'cpu_cpu' && match.fighters.every(f => f.lastMoveLabel !== '') && match.fighters.some(f => f.health < f.maxHealth);
  }, { }, { timeout: 20000 });
  assert.equal(await page.getByRole('button', { name: 'Jab (F)', exact: true }).count(), 0);
  await page.screenshot({ path: path.join(output, 'match.png') });
  await page.getByRole('button', { name: 'Moves', exact: true }).click();
  const pausedTick = await page.evaluate(() => window.__fighterMatch.tick);
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(() => window.__fighterMatch.tick), pausedTick);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.waitForFunction(tick => window.__fighterMatch.tick > tick, pausedTick);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(120);
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.screenshot({ path: path.join(output, 'phone.png') });

  const simulations = await page.evaluate(async () => {
    const { createMatchState, stepMatchFrame, EMPTY_INPUT } = await import('/gameplay/fighter/fighterEngine.ts');
    const { FIGHTER_ROSTER } = await import('/gameplay/fighter/fighterRoster.ts');
    const results = [];
    for (const p1 of FIGHTER_ROSTER) for (const p2 of FIGHTER_ROSTER) {
      const match = createMatchState(p1.id, p2.id, 'cpu_cpu');
      const noisy = createMatchState(p1.id, p2.id, 'cpu_cpu');
      const heldInput = { ...EMPTY_INPUT, left: true, down: true, hp: true, special: true, superBtn: true };
      let equal = true;
      for (let i = 0; i < 30000 && match.phase !== 'match_end'; i++) {
        stepMatchFrame(match, EMPTY_INPUT);
        stepMatchFrame(noisy, heldInput, heldInput);
        if (i % 300 === 0 && JSON.stringify(match) !== JSON.stringify(noisy)) equal = false;
      }
      results.push({ p1: p1.id, p2: p2.id, phase: match.phase, winner: match.winnerSlot, rounds: match.round, manualInputIgnored: equal && JSON.stringify(match) === JSON.stringify(noisy) });
    }
    const local = createMatchState('zgod', 'xgod', '2p_local');
    const single = createMatchState('zgod', 'xgod', '1p_cpu');
    for (let i = 0; i < 300; i++) { stepMatchFrame(local, EMPTY_INPUT, EMPTY_INPUT); stepMatchFrame(single, EMPTY_INPUT); }
    return { results, localIdle: local.fighters.every(f => f.health === f.maxHealth && f.currentMove === null && Math.abs(f.x) === 2.3), singleP1Idle: Object.values(single.fighters[0].lastInput).every(value => value === false) && single.fighters[0].currentMove === null };
  });
  fs.writeFileSync(path.join(output, 'simulations.json'), JSON.stringify(simulations, null, 2));
  assert(simulations.localIdle, 'Local VS must leave both fighters under player control');
  assert(simulations.singleP1Idle, '1P vs CPU must leave fighter one under player control');
  for (const result of simulations.results) {
    assert.equal(result.phase, 'match_end', JSON.stringify(result));
    assert(result.manualInputIgnored, JSON.stringify(result));
  }
  // Advance the actual watched match through its remaining rounds and use the UI rematch.
  await page.evaluate(async () => {
    const { stepMatchFrame, EMPTY_INPUT } = await import('/gameplay/fighter/fighterEngine.ts');
    for (let i = 0; i < 30000 && window.__fighterMatch.phase !== 'match_end'; i++) stepMatchFrame(window.__fighterMatch, EMPTY_INPUT);
  });
  await page.getByRole('button', { name: 'Rematch', exact: true }).click();
  await page.waitForFunction(() => window.__fighterMatch.mode === 'cpu_cpu' && window.__fighterMatch.round === 1 && window.__fighterMatch.phase !== 'match_end');
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: '2P Local VS', exact: true }).click();
  await page.locator('#fighter-start-match-button').click();
  await page.waitForFunction(() => window.__fighterMatch.mode === '2p_local');
  await page.getByRole('button', { name: 'Jab (F)', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Exit', exact: true }).click();
  await page.locator('#open-fighter-minigame-button').waitFor();
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ ...simulations, errors }, null, 2));
  console.log('PASS: CPU vs CPU selection, autonomous combat, pause/resume, rematch, mode switching, phone layout, all 25 full AI matchups and ignored combat inputs.');
} finally {
  await browser?.close();
  server.kill();
}
