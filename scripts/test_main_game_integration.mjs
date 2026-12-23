import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const OUT = 'output/main-game-integration';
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

  // Seed realistic saved progress (2 cleared chapters, 1 full sweep, 200 Gold, 1 cleared hero, 3 fighter wins + 1 arcade crown)
  await page.addInitScript(() => {
    localStorage.setItem('unknownUniverse.bestRanks.v1', JSON.stringify({ 1: 'S', 2: 'A' }));
    localStorage.setItem('unknownUniverse.levelSweeps.v1', JSON.stringify([1]));
    localStorage.setItem('unknownUniverse.heroClears.v1', JSON.stringify(['xgod']));
    localStorage.setItem('unknownUniverse.fighterRecords.v1', JSON.stringify({
      version: 1, wins: 3, losses: 1, winStreak: 2, bestStreak: 2, arcadeClears: ['xgod'], clearedDrills: [], totalGoldEarned: 240
    }));
    localStorage.setItem('unknownUniverse.wallet.v1', JSON.stringify({
      version: 1, gold: 200, receipts: [], pending: null, owned: [], equipped: { ink: 'classic', trail: 'none', burst: 'classic', face: 'none', head: 'none', outfit: 'none', xgodSpecial: 'classic', kaiSpecial: 'classic', buddy: 'none' },
      inventory: {}, cards: ['xgod-3d'], crateReveal: null, cratesOpened: 1
    }));
    // Mark updates as seen so title screen opens cleanly without modal blocking click
    localStorage.setItem('unknownUniverse.updateHistory.v1', '20261220');
  });

  // 1. Verify Title Screen Hub & Universe Progress bar + CRATE READY! badge
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  const bar = page.getByTestId('universe-progress-bar');
  await bar.waitFor({ state: 'visible' });
  const barText = await bar.textContent();
  assert.match(barText || '', /Chapters:\s*2\/6/);
  assert.match(barText || '', /1 S-Rank/);
  assert.match(barText || '', /100% Sweeps:\s*1\/6 ★/);
  assert.match(barText || '', /VS Fighter:\s*3W–1L/);
  assert.match(barText || '', /👑 1\/12/);
  assert.match(await page.getByLabel('Shop wallet').textContent() || '', /CRATE READY!/);
  await page.screenshot({ path: `${OUT}/01_title_hub.png` });

  // Open What's New and verify latest update title
  await page.getByRole('button', { name: 'What’s New' }).click();
  await page.getByText('Universe Fighter VS, Chapter Replay & Holiday Crates').waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /Close|Got it|Back/i }).first().click();

  // 2. Verify Character Select Chapter Replay Map + Hero Clear Crown + Launch Chapter 3 Replay!
  await page.locator('#start-game-button').click();
  await page.getByTestId('chapter-select-strip').waitFor({ state: 'visible' });
  assert.equal(await page.getByTestId('chapter-select-3').isEnabled(), true, 'Chapter 3 must be unlocked after clearing L2');
  assert.equal(await page.getByTestId('chapter-select-4').isEnabled(), false, 'Chapter 4 must stay locked before clearing L3');
  assert.match(await page.getByTestId('chapter-select-1').textContent() || '', /L1 ★/, 'Swept chapter L1 must show gold star');
  assert.match(await page.locator('[data-character-id="xgod"]').textContent() || '', /👑 CLEARED/);
  await page.getByTestId('chapter-select-3').click();
  await page.screenshot({ path: `${OUT}/02_character_select_chapters.png` });
  await page.locator('[data-character-id="xgod"]').click();

  // Wait for Level 3 HUD to appear
  await page.getByText(/L3 · THE FURNACE/).waitFor({ state: 'visible', timeout: 15000 });
  const gearBar = page.getByLabel('Active gear');
  await gearBar.getByText(/Flame Sword/).waitFor({ state: 'visible' });
  await gearBar.getByText(/Shield/).waitFor({ state: 'visible' });
  const itemHud = await page.getByTestId('hud-items-counter').textContent();
  assert.match(itemHud || '', /✦ \d+\/\d+/, `Expected live level item counter in HUD, got: ${itemHud}`);
  await page.screenshot({ path: `${OUT}/03_level3_hud.png` });

  // 3. Verify Pause menu has Restart Level + Save & Quit
  await page.getByRole('button', { name: 'II', exact: true }).click();
  await page.getByRole('button', { name: 'Restart Level', exact: true }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Save & Quit', exact: true }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Save & Quit', exact: true }).click();
  await bar.waitFor({ state: 'visible' });

  // 4. Verify pressing F in Fighter mode NEVER triggers browser fullscreen!
  await page.evaluate(() => {
    window.__fullscreenCalls = 0;
    document.documentElement.requestFullscreen = () => {
      window.__fullscreenCalls += 1;
      return Promise.resolve();
    };
  });
  await page.locator('#open-fighter-minigame-button').click();
  await page.getByTestId('fighter-select-screen').waitFor({ state: 'visible' });
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(150);
  const fsCalls = await page.evaluate(() => window.__fullscreenCalls);
  assert.equal(fsCalls, 0, 'Pressing F in Fighter mode must NOT trigger requestFullscreen!');

  assert.deepEqual(errors, [], `Unexpected errors/404s: ${errors.join('; ')}`);
  console.log('PASS: Title Hub progress bar, CRATE READY badge, What’s New, Chapter Select Replay Map, HUD gear pills, Pause Restart Level, and Fighter F-key fullscreen fix all verified!');
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
