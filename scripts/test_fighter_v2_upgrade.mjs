import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const OUT = 'output/fighter-v2-upgrade';
await fs.mkdir(OUT, { recursive: true });

const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const origin = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const errors = [];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.url().startsWith(origin) && res.status() >= 400) {
      errors.push(`HTTP ${res.status()} ${res.url()}`);
    }
  });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ body: '', contentType: 'text/css' }));

  // 1. Open Fighter Select & verify all 12 fighters playable + 5 arenas cycling with V
  await page.goto(`${origin}?mode=fighter`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('fighter-select-screen').waitFor();

  const playableCount = await page.locator('[data-testid^="roster-tile-"][data-playable="true"]').count();
  const lockedCount = await page.locator('[data-testid^="roster-tile-"][data-playable="false"]').count();
  assert.equal(playableCount, 12, `Expected all 12 fighters playable, got ${playableCount}`);
  assert.equal(lockedCount, 0, `Expected 0 locked fighters, got ${lockedCount}`);

  const arenaNames = ['Rooftop Dojo', 'Witchwood', 'Cinder Furnace', 'Moonlit Mausoleum', 'Dread Citadel'];
  for (const name of arenaNames) {
    assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1, `Missing arena button: ${name}`);
  }
  await page.keyboard.press('KeyV');
  assert.equal(await page.getByRole('button', { name: 'Witchwood', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('KeyV');
  assert.equal(await page.getByRole('button', { name: 'Cinder Furnace', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: `${OUT}/01_select_12_fighters.png` });

  // 2. Test Pass 1: Pause modal + Target Combo (LP -> HP) in 2P Local VS on Dread Citadel (X-God vs Void Regent!)
  await page.getByRole('button', { name: '2P Local VS', exact: true }).click();
  await page.getByRole('button', { name: 'Dread Citadel', exact: true }).click();
  await page.getByTestId('roster-tile-xgod').hover();
  await page.getByTestId('pick-p1-xgod').click();
  await page.getByTestId('roster-tile-void_regent').hover();
  await page.getByTestId('pick-p2-void_regent').click();
  await page.locator('#fighter-start-match-button').click();

  await page.waitForFunction(() => {
    const st = JSON.parse(window.render_fighter_to_text?.() || '{}');
    return st.modelsLoaded && st.phase === 'fighting';
  });

  // Verify Dread Citadel screenshot & Void Regent loaded
  await page.screenshot({ path: `${OUT}/02_xgod_vs_void_regent_dread.png` });

  // Test mid-match Pause modal freezes simulation ticks
  await page.keyboard.press('Escape');
  await page.getByTestId('fighter-pause-modal').waitFor({ state: 'visible' });
  const tickPaused1 = await page.evaluate(() => JSON.parse(window.render_fighter_to_text()).tick);
  await page.waitForTimeout(250);
  const tickPaused2 = await page.evaluate(() => JSON.parse(window.render_fighter_to_text()).tick);
  assert.equal(tickPaused2, tickPaused1, 'Match ticks must stay frozen while paused');
  await page.getByRole('button', { name: 'Resume Fight', exact: true }).click();
  await page.getByTestId('fighter-pause-modal').waitFor({ state: 'hidden' });

  // Test LP -> HP Target Combo chain!
  await page.evaluate(() => {
    window.__fighterMatch.fighters[0].x = -0.5;
    window.__fighterMatch.fighters[1].x = 0.5;
  });
  await page.keyboard.press('KeyF', { delay: 30 });
  await page.waitForTimeout(130);
  await page.keyboard.press('KeyG', { delay: 30 });
  await page.waitForFunction(() => {
    const st = JSON.parse(window.render_fighter_to_text?.() || '{}');
    return st.fighters?.[0]?.combo >= 2;
  }, { timeout: 3000 });

  // 3. Test Pass 2: 1P vs CPU Win persists Fighter Records & credits Workshop Gold!
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByTestId('fighter-select-screen').waitFor();
  await page.getByRole('button', { name: '1P vs CPU', exact: true }).click();
  await page.getByRole('button', { name: 'Cinder Furnace', exact: true }).click();
  await page.getByTestId('roster-tile-ezra').hover();
  await page.getByTestId('pick-p1-ezra').click();
  await page.getByTestId('roster-tile-killer_klause').hover();
  await page.getByTestId('pick-p2-killer_klause').click();
  await page.locator('#fighter-start-match-button').click();

  await page.waitForFunction(() => {
    const st = JSON.parse(window.render_fighter_to_text?.() || '{}');
    return st.modelsLoaded && st.phase === 'fighting';
  });
  await page.screenshot({ path: `${OUT}/03_ezra_vs_klause_furnace.png` });

  // Award match victory to P1 deterministically
  await page.evaluate(() => {
    const m = window.__fighterMatch;
    m.fighters[0].roundWins = 1;
    m.fighters[0].state = 'idle';
    m.fighters[0].y = 0;
    m.fighters[0].x = -0.45;
    m.fighters[0].facing = 1;
    m.fighters[1].health = 1;
    m.fighters[1].state = 'hitstun';
    m.fighters[1].stunFrames = 24;
    m.fighters[1].y = 0;
    m.fighters[1].x = 0.45;
    m.fighters[1].facing = -1;
  });
  await page.keyboard.press('KeyF', { delay: 50 });
  await page.getByTestId('fighter-gold-reward').waitFor({ state: 'visible', timeout: 8000 });
  const rewardText = await page.getByTestId('fighter-gold-reward').textContent();
  assert.match(rewardText || '', /\+\d+ GOLD/);

  const persisted = await page.evaluate(() => ({
    records: JSON.parse(localStorage.getItem('unknownUniverse.fighterRecords.v1') || '{}'),
    wallet: JSON.parse(localStorage.getItem('unknownUniverse.wallet.v1') || '{}'),
  }));
  assert.equal(persisted.records.wins, 1, 'Expected 1 recorded win');
  assert.equal(persisted.records.winStreak, 1, 'Expected winStreak 1');
  assert(persisted.wallet.gold >= 40, `Expected Workshop wallet gold >= 40, got ${persisted.wallet.gold}`);

  // 4. Test remaining new fighters + Moonlit Mausoleum arena load cleanly (zero 404s!)
  await page.getByRole('button', { name: 'Character Select', exact: true }).click();
  const pairs = [
    ['elytron', 'teleportation_c', 'Moonlit Mausoleum'],
    ['shadow_kid', 'turkey_king', 'Witchwood'],
  ];
  for (const [f1, f2, arenaName] of pairs) {
    await page.getByTestId('fighter-select-screen').waitFor();
    await page.getByRole('button', { name: '2P Local VS', exact: true }).click();
    await page.getByRole('button', { name: arenaName, exact: true }).click();
    await page.getByTestId(`roster-tile-${f1}`).hover();
    await page.getByTestId(`pick-p1-${f1}`).click();
    await page.getByTestId(`roster-tile-${f2}`).hover();
    await page.getByTestId(`pick-p2-${f2}`).click();
    await page.locator('#fighter-start-match-button').click();
    await page.waitForFunction(() => {
      const st = JSON.parse(window.render_fighter_to_text?.() || '{}');
      return st.modelsLoaded && st.phase === 'fighting';
    });
    const st = await page.evaluate(() => JSON.parse(window.render_fighter_to_text()));
    assert.equal(st.clipCounts[0], 24, `${f1} should load 24 sprite frames`);
    assert.equal(st.clipCounts[1], 24, `${f2} should load 24 sprite frames`);
    await page.screenshot({ path: `${OUT}/04_${f1}_vs_${f2}.png` });
    await page.getByRole('button', { name: 'Select', exact: true }).click();
  }

  // 5. Verify Arcade Ladder Stage 5 Final Boss is Void Regent on Dread Citadel!
  await page.getByTestId('fighter-select-screen').waitFor();
  await page.getByRole('button', { name: '1P Arcade', exact: true }).click();
  await page.getByTestId('roster-tile-xgod').hover();
  await page.getByTestId('pick-p1-xgod').click();
  await page.locator('#fighter-start-match-button').click();
  await page.waitForFunction(() => JSON.parse(window.render_fighter_to_text?.() || '{}').modelsLoaded);
  // Advance to Stage 5 through Next Opponent clicks
  for (let stage = 1; stage < 5; stage++) {
    await page.waitForFunction(() => JSON.parse(window.render_fighter_to_text?.() || '{}').phase === 'fighting');
    await page.evaluate(() => {
      const m = window.__fighterMatch;
      m.fighters[0].roundWins = 1;
      m.fighters[0].state = 'idle';
      m.fighters[0].y = 0;
      m.fighters[0].x = -0.45;
      m.fighters[0].facing = 1;
      m.fighters[1].health = 1;
      m.fighters[1].state = 'hitstun';
      m.fighters[1].stunFrames = 24;
      m.fighters[1].y = 0;
      m.fighters[1].x = 0.45;
      m.fighters[1].facing = -1;
    });
    await page.keyboard.press('KeyF', { delay: 50 });
    await page.getByTestId('arcade-next-stage-button').waitFor({ state: 'visible', timeout: 8000 });
    await page.getByTestId('arcade-next-stage-button').click();
  }
  await page.waitForFunction(() => {
    const st = JSON.parse(window.render_fighter_to_text?.() || '{}');
    return st.modelsLoaded && st.arcadeStage === 5;
  });
  const bossState = await page.evaluate(() => JSON.parse(window.render_fighter_to_text()));
  assert.equal(bossState.arena, 'dread', `Expected Stage 5 boss arena to be 'dread', got ${bossState.arena}`);
  assert.equal(bossState.fighters[1].id, 'void_regent', `Expected Stage 5 boss to be 'void_regent', got ${bossState.fighters[1].id}`);

  assert.deepEqual(errors, [], `Unexpected errors/404s: ${errors.join('; ')}`);
  console.log('PASS: All 12 fighters, 5 arenas, LP->HP target combos, Pause modal, Fighter Records + Workshop Gold, and Void Regent Stage 5 Final Boss verified!');
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
