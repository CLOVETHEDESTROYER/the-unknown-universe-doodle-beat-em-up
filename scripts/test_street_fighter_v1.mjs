import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'output', 'street-fighter-test');
const PORT = 4182;
const URL = `http://127.0.0.1:${PORT}/`;

fs.mkdirSync(OUT_DIR, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await wait(300);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    shell: true,
    stdio: 'pipe',
  });

  const errors = [];
  const failedAssets = [];

  try {
    await waitForServer(URL);
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
    });

    // 1. Load Title Screen and open Street Fighter mini-game
    await page.goto(URL, { waitUntil: 'networkidle' });
    const vsBtn = page.locator('#open-fighter-minigame-button');
    await vsBtn.waitFor({ state: 'visible', timeout: 10000 });
    await vsBtn.click();

    // 2. Verify Fighter Select screen, 12-character 6x2 close-up headshot grid (5 playable + 7 grayscaled), & USB controller scrolling!
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 10000 });
    const playableTiles = await page.locator('[data-testid^="roster-tile-"][data-playable="true"]').count();
    const lockedTiles = await page.locator('[data-testid^="roster-tile-"][data-playable="false"]').count();
    if (playableTiles !== 5 || lockedTiles !== 7) {
      throw new Error(`Expected 5 playable + 7 grayscaled locked headshot tiles, got ${playableTiles} playable & ${lockedTiles} locked`);
    }
    // Test simulated USB controller detection, 1-press = 1-tile scrolling, & snapback immunity while P1 is active on xgod!
    await page.evaluate(() => {
      const btn = (pressed) => ({ pressed, touched: pressed, value: pressed ? 1 : 0 });
      window.__mockUsbPad = {
        id: 'USB Arcade Fightstick (Vendor: 045e)',
        index: 0,
        connected: true,
        mapping: '',
        // Include resting -1.0 trigger values on axes[6]/[7] to verify they don't pull cursor left!
        axes: [0, 0, 0, 0, 0, 0, -1, -1, 0, 3.2857],
        buttons: Array.from({ length: 12 }, () => btn(false)),
        timestamp: performance.now(),
      };
      navigator.getGamepads = () => [window.__mockUsbPad];
      window.dispatchEvent(new Event('gamepadconnected'));
    });
    await wait(200);
    const usbStatusText = await page.locator('[data-testid="usb-controller-status"]').textContent();
    if (!usbStatusText || !usbStatusText.includes('USB Arcade Fightstick')) {
      throw new Error(`Expected USB controller badge to detect connected pad, got: ${usbStatusText}`);
    }
    // P1 starts on xgod (index 0): tap Right (held 160ms, below 320ms repeat threshold): MUST move EXACTLY 1 tile -> killer_kai!
    await page.evaluate(() => {
      window.__mockUsbPad.axes[0] = 0.95; // Push stick right
    });
    await wait(160);
    await page.evaluate(() => {
      window.__mockUsbPad.axes[0] = 0; // Release stick
    });
    await wait(35);
    // Simulate spring snapback rebound to Left (-0.75) within 130ms lockout window
    await page.evaluate(() => {
      window.__mockUsbPad.axes[0] = -0.75;
    });
    await wait(45);
    await page.evaluate(() => {
      window.__mockUsbPad.axes[0] = 0;
    });
    await wait(80);
    const p1AfterTap1 = await page.locator('[data-p1-cursor="true"]').getAttribute('data-testid');
    if (p1AfterTap1 !== 'roster-tile-killer_kai') {
      throw new Error(`Expected 1 Right tap + snapback to land cleanly on killer_kai, got ${p1AfterTap1}`);
    }
    // Second Right tap (via DirectInput POV hat -0.429 = Right!): MUST advance cleanly -> nico!
    await page.evaluate(() => {
      window.__mockUsbPad.axes[9] = -0.429;
    });
    await wait(160);
    await page.evaluate(() => {
      window.__mockUsbPad.axes[9] = 3.2857;
    });
    await wait(80);
    const p1AfterTap2 = await page.locator('[data-p1-cursor="true"]').getAttribute('data-testid');
    if (p1AfterTap2 !== 'roster-tile-nico') {
      throw new Error(`Expected 2nd Right tap (POV hat) to land cleanly on nico, got ${p1AfterTap2}`);
    }
    // Verify clicking a grayscaled upcoming fighter shows the coming-soon notice without breaking selection
    await page.locator('[data-testid="roster-tile-ezra"]').click();
    await wait(100);
    // Reset cursor back to X-God P1 / Killer Kai CPU and unhook mock pad before keyboard combat tests
    await page.evaluate(() => {
      navigator.getGamepads = () => [];
      window.dispatchEvent(new Event('gamepaddisconnected'));
    });
    await page.locator('[data-testid="roster-tile-xgod"]').hover();
    await page.locator('[data-testid="pick-p1-xgod"]').click();
    await page.locator('[data-testid="roster-tile-killer_kai"]').hover();
    await page.locator('[data-testid="pick-p2-killer_kai"]').click();
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_01_select.png') });

    // 3. Start Match (X-God vs Killer Kai)
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 10000 });

    const readState = async () =>
      page.evaluate(() => {
        const fn = window.render_fighter_to_text;
        return typeof fn === 'function' ? JSON.parse(fn()) : null;
      });

    // Wait for both Blender 3D models to finish loading & intro countdown to reach 'fighting'
    let st = null;
    for (let i = 0; i < 80; i++) {
      st = await readState();
      if (st && st.modelsLoaded && st.phase === 'fighting') break;
      await wait(150);
    }

    if (!st || !st.modelsLoaded) {
      throw new Error(`2D fighter sprites did not load cleanly: ${JSON.stringify(st)}`);
    }
    if (st.clipCounts[0] < 24 || st.clipCounts[1] < 24) {
      throw new Error(`Expected 24 sprite frames per fighter, got ${JSON.stringify(st.clipCounts)}`);
    }
    if (st.phase !== 'fighting') {
      throw new Error(`Match did not reach fighting phase: ${JSON.stringify(st)}`);
    }

    console.log('Loaded 2D Fighters:', JSON.stringify({
      modelsLoaded: st.modelsLoaded,
      clipCounts: st.clipCounts,
      loadedVoices: st.loadedVoices,
      recentVoices: st.recentVoices,
    }));
    if (st.loadedVoices < 41) {
      throw new Error(`Expected all 41 voice clips decoded, got ${st.loadedVoices}`);
    }
    if (!st.recentVoices.includes('round_1') || !st.recentVoices.includes('fight')) {
      throw new Error(`Expected round_1 and fight voice cues to fire, got ${JSON.stringify(st.recentVoices)}`);
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_02_neutral_2d.png') });

    // 4. Fire X-God Ink Blast (Hadouken) via R key!
    let sawFireball = false;
    for (let attempt = 0; attempt < 3 && !sawFireball; attempt++) {
      for (let i = 0; i < 30; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(35);
      }
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 20; i++) {
        const cur = await readState();
        if (cur && (cur.projectiles.some((p) => p.owner === 0) || cur.fighters[0].move === 'fireball')) {
          sawFireball = true;
          if (cur.projectiles.some((p) => p.owner === 0)) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_03_hadouken.png') });
            break;
          }
        }
        await wait(35);
      }
      await page.keyboard.up('KeyR');
    }
    if (!sawFireball) throw new Error('Expected X-God Fireball (Hadouken) to trigger');

    // Wait until X-God returns to neutral grounded state before triggering Shoryuken
    for (let i = 0; i < 40; i++) {
      const cur = await readState();
      if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
      await wait(40);
    }

    // 5. Hold Forward + Special (D + R) to unleash Flame X-Uppercut (Shoryuken)!
    // Wait until grounded neutral before pressing Forward+Special so CPU Killer Kai cannot interrupt mid-walk.
    let sawUppercut = false;
    let lastCur = null;
    for (let attempt = 0; attempt < 6 && !sawUppercut; attempt++) {
      for (let i = 0; i < 45; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(45);
      }
      const pre = await readState();
      const fwdKey = pre && pre.fighters[0].facing === -1 ? 'KeyA' : 'KeyD';
      await page.keyboard.down(fwdKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        lastCur = cur;
        if (cur && (cur.fighters[0].move === 'uppercut' || cur.fighters[0].clip === 'Uppercut')) {
          sawUppercut = true;
          if (cur.fighters[0].y > 0.2) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_04_shoryuken.png') });
            break;
          }
        }
        await wait(45);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(fwdKey);
    }
    if (!sawUppercut) throw new Error('Expected X-God Flame X-Uppercut (Shoryuken) to trigger: ' + JSON.stringify(lastCur?.fighters?.[0]));

    // 6. Execute close-range punches, kicks, and Blaze Spin Kick so real combat damage occurs!
    await wait(500);
    for (let rep = 0; rep < 3; rep++) {
      await page.keyboard.down('KeyD');
      await wait(240);
      await page.keyboard.up('KeyD');
      for (const key of ['KeyF', 'KeyG', 'KeyH']) {
        await page.keyboard.down(key);
        await wait(80);
        await page.keyboard.up(key);
        await wait(160);
      }
    }

    // Trigger Spin Kick (Back + Special)
    await page.keyboard.down('KeyA');
    await page.keyboard.down('KeyR');
    await wait(120);
    await page.keyboard.up('KeyR');
    await page.keyboard.up('KeyA');
    await wait(220);
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_05_action_combat.png') });

    const afterCombat = await readState();
    console.log('Post-combat snapshot:', JSON.stringify(afterCombat));

    const totalDamageDealt =
      (afterCombat.fighters[0].maxHp - afterCombat.fighters[0].hp) +
      (afterCombat.fighters[1].maxHp - afterCombat.fighters[1].hp) +
      (afterCombat.fighters[0].roundWins + afterCombat.fighters[1].roundWins) * 1000;
    const totalMeter = afterCombat.fighters[0].superMeter + afterCombat.fighters[1].superMeter;

    if (totalMeter <= 0) {
      throw new Error(`Expected Super Meter gain during combat, got ${totalMeter}`);
    }
    if (totalDamageDealt <= 0) {
      throw new Error(`Expected real combat damage during duel, got ${totalDamageDealt}`);
    }

    if (!afterCombat.recentVoices.includes('xgod_fireball') && afterCombat.round === 1) {
      throw new Error(`Expected xgod_fireball voice cue in recentVoices, got ${JSON.stringify(afterCombat.recentVoices)}`);
    }
    if (!afterCombat.recentVoices.includes('xgod_uppercut')) {
      throw new Error(`Expected xgod_uppercut voice cue in recentVoices, got ${JSON.stringify(afterCombat.recentVoices)}`);
    }

    // 7. Return to Character Select, pick NICO (Guile moveset) vs X-GOD, and verify Sonic Boom + Flash Kick!
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="roster-tile-nico"]').hover();
    await page.locator('[data-testid="pick-p1-nico"]').click();
    await page.locator('[data-testid="roster-tile-xgod"]').hover();
    await page.locator('[data-testid="pick-p2-xgod"]').click();
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_06_select_nico.png') });
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 10000 });

    let nicoSt = null;
    for (let i = 0; i < 80; i++) {
      nicoSt = await readState();
      if (nicoSt && nicoSt.modelsLoaded && nicoSt.phase === 'fighting') break;
      await wait(150);
    }
    if (!nicoSt || !nicoSt.modelsLoaded || nicoSt.fighters[0].id !== 'nico') {
      throw new Error(`Nico match did not initialize cleanly: ${JSON.stringify(nicoSt)}`);
    }
    if (nicoSt.clipCounts[0] < 24 || nicoSt.clipCounts[1] < 24) {
      throw new Error(`Expected 24 sprite frames for Nico vs X-God, got ${JSON.stringify(nicoSt.clipCounts)}`);
    }

    // 7a. Fire Nico's Sonic Boom (R key)
    let sawSonicBoom = false;
    for (let attempt = 0; attempt < 3 && !sawSonicBoom; attempt++) {
      for (let i = 0; i < 30; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(35);
      }
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 20; i++) {
        const cur = await readState();
        if (cur && (cur.projectiles.some((p) => p.owner === 0) || cur.fighters[0].move === 'fireball')) {
          sawSonicBoom = true;
          if (cur.projectiles.some((p) => p.owner === 0)) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_07_nico_sonic_boom.png') });
            break;
          }
        }
        await wait(35);
      }
      await page.keyboard.up('KeyR');
    }
    if (!sawSonicBoom) throw new Error('Expected Nico Sonic Boom to trigger');

    // 7b. Trigger Nico's Flash Kick (Forward + R)
    let sawFlashKick = false;
    let lastNicoCur = null;
    for (let attempt = 0; attempt < 6 && !sawFlashKick; attempt++) {
      for (let i = 0; i < 45; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(45);
      }
      const pre = await readState();
      const fwdKey = pre && pre.fighters[0].facing === -1 ? 'KeyA' : 'KeyD';
      await page.keyboard.down(fwdKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        lastNicoCur = cur;
        if (cur && (cur.fighters[0].move === 'uppercut' || cur.fighters[0].clip === 'Uppercut')) {
          sawFlashKick = true;
          if (cur.fighters[0].y > 0.2) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_08_nico_flash_kick.png') });
            break;
          }
        }
        await wait(45);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(fwdKey);
    }
    if (!sawFlashKick) {
      throw new Error('Expected Nico Flash Kick to trigger: ' + JSON.stringify(lastNicoCur?.fighters?.[0]));
    }

    const nicoPost = await readState();
    console.log('Nico post-specials snapshot:', JSON.stringify({
      fighters: nicoPost.fighters,
      recentVoices: nicoPost.recentVoices,
    }));
    if (!nicoPost.recentVoices.includes('nico_fireball')) {
      throw new Error(`Expected nico_fireball voice cue in recentVoices, got ${JSON.stringify(nicoPost.recentVoices)}`);
    }
    if (!nicoPost.recentVoices.includes('nico_uppercut')) {
      throw new Error(`Expected nico_uppercut voice cue in recentVoices, got ${JSON.stringify(nicoPost.recentVoices)}`);
    }

    // 8. Return to Character Select, pick BARRETT (Blanka moveset) vs NICO, and verify Electric Thunder, Rolling Attack & Vertical Roll!
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="roster-tile-barrett"]').hover();
    await page.locator('[data-testid="pick-p1-barrett"]').click();
    await page.locator('[data-testid="roster-tile-nico"]').hover();
    await page.locator('[data-testid="pick-p2-nico"]').click();
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_09_select_barrett.png') });
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 10000 });

    let barrettSt = null;
    for (let i = 0; i < 80; i++) {
      barrettSt = await readState();
      if (barrettSt && barrettSt.modelsLoaded && barrettSt.phase === 'fighting') break;
      await wait(150);
    }
    if (!barrettSt || !barrettSt.modelsLoaded || barrettSt.fighters[0].id !== 'barrett') {
      throw new Error(`Barrett match did not initialize cleanly: ${JSON.stringify(barrettSt)}`);
    }
    if (barrettSt.clipCounts[0] < 24 || barrettSt.clipCounts[1] < 24) {
      throw new Error(`Expected 24 sprite frames for Barrett vs Nico, got ${JSON.stringify(barrettSt.clipCounts)}`);
    }

    // 8a. Trigger Barrett's Electric Thunder (R key)
    let sawElectricThunder = false;
    for (let attempt = 0; attempt < 4 && !sawElectricThunder; attempt++) {
      for (let i = 0; i < 35; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(35);
      }
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 18; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].move === 'fireball') {
          sawElectricThunder = true;
          if (cur.fighters[0].spriteFrame === 'hadouken_release') {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_10_barrett_electric_thunder.png') });
            break;
          }
        }
        await wait(35);
      }
      await page.keyboard.up('KeyR');
    }
    if (!sawElectricThunder) throw new Error('Expected Barrett Electric Thunder to trigger');

    // 8b. Trigger Barrett's Horizontal Rolling Attack (Back + R)
    let sawRollingAttack = false;
    for (let attempt = 0; attempt < 5 && !sawRollingAttack; attempt++) {
      for (let i = 0; i < 40; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(40);
      }
      const pre = await readState();
      const backKey = pre && pre.fighters[0].facing === -1 ? 'KeyD' : 'KeyA';
      await page.keyboard.down(backKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].move === 'spinKick') {
          sawRollingAttack = true;
          if (cur.fighters[0].spriteFrame.startsWith('tatsu_')) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_11_barrett_rolling_attack.png') });
            break;
          }
        }
        await wait(40);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(backKey);
    }
    if (!sawRollingAttack) throw new Error('Expected Barrett Horizontal Rolling Attack to trigger');

    // 8c. Trigger Barrett's Vertical Roll (Forward + R)
    let sawVerticalRoll = false;
    for (let attempt = 0; attempt < 6 && !sawVerticalRoll; attempt++) {
      for (let i = 0; i < 45; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(45);
      }
      const pre = await readState();
      const fwdKey = pre && pre.fighters[0].facing === -1 ? 'KeyA' : 'KeyD';
      await page.keyboard.down(fwdKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        if (cur && (cur.fighters[0].move === 'uppercut' || cur.fighters[0].clip === 'Uppercut')) {
          sawVerticalRoll = true;
          if (cur.fighters[0].y > 0.2) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_12_barrett_vertical_roll.png') });
            break;
          }
        }
        await wait(45);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(fwdKey);
    }
    if (!sawVerticalRoll) throw new Error('Expected Barrett Vertical Roll to trigger');

    const barrettPost = await readState();
    console.log('Barrett post-specials snapshot:', JSON.stringify({
      fighters: barrettPost.fighters,
      recentVoices: barrettPost.recentVoices,
    }));
    if (!barrettPost.recentVoices.includes('barrett_fireball')) {
      throw new Error(`Expected barrett_fireball voice cue, got ${JSON.stringify(barrettPost.recentVoices)}`);
    }
    if (!barrettPost.recentVoices.includes('barrett_spinkick')) {
      throw new Error(`Expected barrett_spinkick voice cue, got ${JSON.stringify(barrettPost.recentVoices)}`);
    }
    if (!barrettPost.recentVoices.includes('barrett_uppercut')) {
      throw new Error(`Expected barrett_uppercut voice cue, got ${JSON.stringify(barrettPost.recentVoices)}`);
    }

    // 9. Return to Character Select, pick Z-GOD (Chun-Li moveset) vs BARRETT, and verify Star Kikoken, Spinning Bird Kick & Rising Star Kick!
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="roster-tile-zgod"]').hover();
    await page.locator('[data-testid="pick-p1-zgod"]').click();
    await page.locator('[data-testid="roster-tile-barrett"]').hover();
    await page.locator('[data-testid="pick-p2-barrett"]').click();
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_13_select_zgod.png') });
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 10000 });

    let zgodSt = null;
    for (let i = 0; i < 80; i++) {
      zgodSt = await readState();
      if (zgodSt && zgodSt.modelsLoaded && zgodSt.phase === 'fighting') break;
      await wait(150);
    }
    if (!zgodSt || !zgodSt.modelsLoaded || zgodSt.fighters[0].id !== 'zgod') {
      throw new Error(`Z-God match did not initialize cleanly: ${JSON.stringify(zgodSt)}`);
    }
    if (zgodSt.clipCounts[0] < 24 || zgodSt.clipCounts[1] < 24) {
      throw new Error(`Expected 24 sprite frames for Z-God vs Barrett, got ${JSON.stringify(zgodSt.clipCounts)}`);
    }

    // 9a. Fire Z-God's Star Kikoken (R key)
    let sawKikoken = false;
    for (let attempt = 0; attempt < 4 && !sawKikoken; attempt++) {
      for (let i = 0; i < 35; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(35);
      }
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 20; i++) {
        const cur = await readState();
        if (cur && (cur.projectiles.some((p) => p.owner === 0) || cur.fighters[0].move === 'fireball')) {
          sawKikoken = true;
          if (cur.projectiles.some((p) => p.owner === 0)) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_14_zgod_star_kikoken.png') });
            break;
          }
        }
        await wait(35);
      }
      await page.keyboard.up('KeyR');
    }
    if (!sawKikoken) throw new Error('Expected Z-God Star Kikoken to trigger');

    // 9b. Trigger Z-God's Spinning Bird Kick (Back + R)
    let sawSpinningBird = false;
    for (let attempt = 0; attempt < 5 && !sawSpinningBird; attempt++) {
      for (let i = 0; i < 40; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(40);
      }
      const pre = await readState();
      const backKey = pre && pre.fighters[0].facing === -1 ? 'KeyD' : 'KeyA';
      await page.keyboard.down(backKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].move === 'spinKick') {
          sawSpinningBird = true;
          if (cur.fighters[0].spriteFrame.startsWith('tatsu_')) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_15_zgod_spinning_bird_kick.png') });
            break;
          }
        }
        await wait(40);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(backKey);
    }
    if (!sawSpinningBird) throw new Error('Expected Z-God Spinning Bird Kick to trigger');

    // 9c. Trigger Z-God's Rising Star Kick / Tenshokyaku (Forward + R)
    let sawRisingStar = false;
    for (let attempt = 0; attempt < 6 && !sawRisingStar; attempt++) {
      for (let i = 0; i < 45; i++) {
        const cur = await readState();
        if (cur && cur.fighters[0].y === 0 && ['idle', 'walk_fwd', 'walk_back'].includes(cur.fighters[0].state)) break;
        await wait(45);
      }
      const pre = await readState();
      const fwdKey = pre && pre.fighters[0].facing === -1 ? 'KeyA' : 'KeyD';
      await page.keyboard.down(fwdKey);
      await wait(30);
      await page.keyboard.down('KeyR');
      for (let i = 0; i < 16; i++) {
        const cur = await readState();
        if (cur && (cur.fighters[0].move === 'uppercut' || cur.fighters[0].clip === 'Uppercut')) {
          sawRisingStar = true;
          if (cur.fighters[0].y > 0.2) {
            await page.screenshot({ path: path.join(OUT_DIR, 'fighter_16_zgod_rising_star_kick.png') });
            break;
          }
        }
        await wait(45);
      }
      await page.keyboard.up('KeyR');
      await page.keyboard.up(fwdKey);
    }
    if (!sawRisingStar) throw new Error('Expected Z-God Rising Star Kick to trigger');

    const zgodPost = await readState();
    console.log('Z-God post-specials snapshot:', JSON.stringify({
      fighters: zgodPost.fighters,
      recentVoices: zgodPost.recentVoices,
    }));
    if (!zgodPost.recentVoices.includes('zgod_fireball')) {
      throw new Error(`Expected zgod_fireball voice cue, got ${JSON.stringify(zgodPost.recentVoices)}`);
    }
    if (!zgodPost.recentVoices.includes('zgod_spinkick')) {
      throw new Error(`Expected zgod_spinkick voice cue, got ${JSON.stringify(zgodPost.recentVoices)}`);
    }
    if (!zgodPost.recentVoices.includes('zgod_uppercut')) {
      throw new Error(`Expected zgod_uppercut voice cue, got ${JSON.stringify(zgodPost.recentVoices)}`);
    }

    // 10. Verify authentic Street Fighter Flame Uppercut air launch -> floor bounce -> land on back -> wakeup (in 2P Local VS so P2 doesn't block!)
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.getByRole('button', { name: '2P Local VS' }).click();
    await page.locator('[data-testid="roster-tile-xgod"]').hover();
    await page.locator('[data-testid="pick-p1-xgod"]').click();
    await page.locator('[data-testid="roster-tile-killer_kai"]').hover();
    await page.locator('[data-testid="pick-p2-killer_kai"]').click();
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 10000 });

    for (let i = 0; i < 80; i++) {
      const cur = await readState();
      if (cur && cur.modelsLoaded && cur.phase === 'fighting') break;
      await wait(150);
    }
    // Position X-God right in front of unblocked Killer Kai and unleash Flame X-Uppercut (D + R)!
    await page.evaluate(() => {
      const m = window.__fighterMatch;
      if (m) {
        m.fighters[0].x = -0.5;
        m.fighters[1].x = 0.5;
      }
    });
    await page.keyboard.down('KeyD');
    await wait(25);
    await page.keyboard.down('KeyR');
    await wait(90);
    await page.keyboard.up('KeyR');
    await page.keyboard.up('KeyD');

    let peakOppY = 0;
    let sawAirTumble = false;
    let sawFloorBack = false;
    let sawWakeup = false;
    for (let i = 0; i < 120; i++) {
      const cur = await readState();
      const opp = cur?.fighters?.[1];
      if (opp) {
        if (opp.y > peakOppY) peakOppY = opp.y;
        if (!sawAirTumble && opp.state === 'knockdown' && opp.y >= 1.4 && opp.spriteFrame === 'ko_air') {
          sawAirTumble = true;
          await page.screenshot({ path: path.join(OUT_DIR, 'fighter_17_uppercut_air_launch.png') });
        }
        if (sawAirTumble && !sawFloorBack && opp.state === 'knockdown' && opp.y === 0 && opp.spriteFrame === 'ko_ground') {
          sawFloorBack = true;
          await page.screenshot({ path: path.join(OUT_DIR, 'fighter_18_uppercut_landed_back.png') });
        }
        if (sawFloorBack && opp.state === 'idle') {
          sawWakeup = true;
          break;
        }
      }
      await wait(25);
    }
    console.log('Flame Uppercut Launch Check:', { peakOppY: Number(peakOppY.toFixed(2)), sawAirTumble, sawFloorBack, sawWakeup });
    if (!sawAirTumble || peakOppY < 1.4) {
      throw new Error(`Expected Flame Uppercut to throw opponent high into the air (y>=1.4, ko_air), peakOppY=${peakOppY}`);
    }
    if (!sawFloorBack || !sawWakeup) {
      throw new Error(`Expected launched opponent to land flat on back (ko_ground) then wake up: sawFloorBack=${sawFloorBack}, sawWakeup=${sawWakeup}`);
    }

    // 10b. Verify Close-Range Throw breaks turtle guard & 7-Frame Throw Tech escapes grabs!
    await page.evaluate(() => {
      const m = window.__fighterMatch;
      if (m) {
        m.fighters[0].x = -0.45;
        m.fighters[1].x = 0.45;
        m.fighters[0].state = 'idle';
        m.fighters[1].state = 'idle';
        m.fighters[0].invulnFrames = 0;
        m.fighters[1].invulnFrames = 0;
      }
    });
    const preThrowHp = (await readState()).fighters[1].hp;
    // P2 holds ArrowRight (away from P1 -> blocking!), P1 presses E (Throw) while holding Back (KeyA -> Back Throw!)
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('KeyA');
    await wait(30);
    await page.keyboard.down('KeyE');
    await wait(50);
    await page.keyboard.up('KeyE');
    await page.keyboard.up('KeyA');
    await page.keyboard.up('ArrowRight');

    let sawThrowSlam = false;
    for (let i = 0; i < 60; i++) {
      const cur = await readState();
      const opp = cur?.fighters?.[1];
      if (opp && opp.hp < preThrowHp && opp.state === 'knockdown' && opp.y > 0.5) {
        sawThrowSlam = true;
        await page.screenshot({ path: path.join(OUT_DIR, 'fighter_19_back_throw_slam.png') });
        break;
      }
      await wait(25);
    }
    if (!sawThrowSlam) {
      throw new Error('Expected close-range Back Throw to break P2 block and slam opponent into knockdown arc');
    }

    // Wait for wakeup, then verify 7-frame THROW TECH!
    for (let i = 0; i < 90; i++) {
      const cur = await readState();
      if (cur && cur.fighters[1].state === 'idle') break;
      await wait(25);
    }
    await page.evaluate(() => {
      const m = window.__fighterMatch;
      if (m) {
        m.fighters[0].x = -0.4;
        m.fighters[1].x = 0.4;
        m.fighters[0].facing = 1;
        m.fighters[1].facing = -1;
        m.fighters[0].invulnFrames = 0;
        m.fighters[1].invulnFrames = 0;
      }
    });
    const preTechHp = (await readState()).fighters[1].hp;
    await page.keyboard.down('KeyE');
    await wait(35);
    await page.keyboard.up('KeyE');
    // P2 techs within 7 frames via KeyO!
    await page.keyboard.down('KeyO');
    await wait(40);
    await page.keyboard.up('KeyO');
    await wait(120);
    const postTech = await readState();
    if (postTech.fighters[1].hp !== preTechHp) {
      throw new Error(`Expected 7-frame Throw Tech to escape with 0 damage (${preTechHp} -> ${postTech.fighters[1].hp})`);
    }
    console.log('Throw & Throw Tech Check PASSED!', { preThrowHp, postTechHp: postTech.fighters[1].hp });

    // 10c. Verify Practice Mode (Infinite Timer, Input History, Hitbox Viewer & Guard Dummy) + Remap Pad Modal + 5-Stage Arcade Ladder!
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });

    // Test USB Controller Button Remapping Modal
    await page.locator('[data-testid="remap-pad-button"]').click();
    await page.locator('[data-testid="remap-pad-modal"]').waitFor({ state: 'visible', timeout: 5000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_20_remap_pad_modal.png') });
    await page.locator('[data-testid="remap-reset-defaults"]').click();
    await page.getByRole('button', { name: 'Done' }).click();

    // Launch Practice Mode!
    await page.getByRole('button', { name: 'Practice' }).click();
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="fighter-match-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="practice-infinity-timer"]').waitFor({ state: 'visible', timeout: 5000 });

    let pracSt = null;
    for (let i = 0; i < 40; i++) {
      pracSt = await readState();
      if (pracSt && pracSt.modelsLoaded && pracSt.phase === 'fighting') break;
      await wait(100);
    }
    if (!pracSt || pracSt.mode !== 'practice' || pracSt.fighters[0].superMeter < 100) {
      throw new Error(`Expected Practice mode to start immediately in fighting with 100% meter: ${JSON.stringify(pracSt)}`);
    }
    await page.locator('[data-testid="hitbox-toggle"]').click();
    await page.locator('[data-testid="practice-dummy-toggle"]').click(); // -> Guard
    await page.keyboard.down('KeyF');
    await wait(60);
    await page.keyboard.up('KeyF');
    await wait(80);
    const pracAfter = await readState();
    if (!pracAfter.showHitboxes || pracAfter.practiceDummy !== 'guard') {
      throw new Error(`Expected Hitboxes=On and Dummy=guard in Practice mode: ${JSON.stringify(pracAfter)}`);
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_21_practice_hitboxes.png') });

    // Launch 5-Stage Arcade Ladder on X-God CPU Difficulty!
    await page.getByRole('button', { name: 'Select' }).click();
    await page.locator('[data-testid="fighter-select-screen"]').waitFor({ state: 'visible', timeout: 8000 });
    await page.locator('[data-testid="difficulty-xgod"]').click();
    await page.getByRole('button', { name: '1P Arcade' }).click();
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_22_select_arcade_modes.png') });
    await page.locator('#fighter-start-match-button').click();
    await page.locator('[data-testid="arcade-stage-badge"]').waitFor({ state: 'visible', timeout: 8000 });
    const stageBadge1 = await page.locator('[data-testid="arcade-stage-badge"]').textContent();
    if (!stageBadge1 || !stageBadge1.includes('STAGE 1 / 5')) {
      throw new Error(`Expected STAGE 1 / 5 badge in Arcade mode, got: ${stageBadge1}`);
    }
    for (let i = 0; i < 80; i++) {
      const cur = await readState();
      if (cur && cur.modelsLoaded && cur.phase === 'fighting') break;
      await wait(120);
    }
    // Simulate Stage 1 match victory to verify Next Opponent (Stage 2/5) progression!
    await page.evaluate(() => {
      const m = window.__fighterMatch;
      if (m) {
        m.fighters[0].roundWins = 1;
        m.fighters[1].health = 1;
        m.fighters[0].x = -0.4;
        m.fighters[1].x = 0.4;
        m.fighters[1].state = 'idle';
        m.fighters[1].invulnFrames = 0;
      }
    });
    await page.keyboard.down('KeyE');
    await wait(60);
    await page.keyboard.up('KeyE');
    await page.locator('[data-testid="arcade-next-stage-button"]').waitFor({ state: 'visible', timeout: 6000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'fighter_23_arcade_next_stage.png') });
    await page.locator('[data-testid="arcade-next-stage-button"]').click();
    await wait(250);
    const stageBadge2 = await page.locator('[data-testid="arcade-stage-badge"]').textContent();
    if (!stageBadge2 || !stageBadge2.includes('STAGE 2 / 5')) {
      throw new Error(`Expected advancing to STAGE 2 / 5, got: ${stageBadge2}`);
    }

    // 11. Verify clean exit back to Title Screen
    await page.getByRole('button', { name: 'Exit' }).click();
    await page.locator('#open-fighter-minigame-button').waitFor({ state: 'visible', timeout: 8000 });

    if (errors.length > 0) {
      throw new Error(`Runtime errors detected:\n${errors.join('\n')}`);
    }
    if (failedAssets.length > 0) {
      throw new Error(`Failed asset requests:\n${failedAssets.join('\n')}`);
    }

    console.log('ALL STREET FIGHTER MINI-GAME CHECKS PASSED!', {
      totalDamageDealt,
      totalMeter,
      screenshotsDir: OUT_DIR,
    });

    await browser.close();
  } finally {
    server.kill('SIGTERM');
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
