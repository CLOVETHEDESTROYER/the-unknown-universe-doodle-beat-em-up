import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';

const origin = process.env.GAME_TEST_URL || 'http://127.0.0.1:4410';
const browser = await chromium.launch();
try {
  const page = await browser.newPage(devices['Pixel 7 landscape']);
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0, touched: false }));
    const controller = { id: 'QA controller', connected: false, mapping: 'standard', axes: [0, 0], buttons };
    Object.defineProperty(navigator, 'getGamepads', { value: () => controller.connected ? [controller] : [] });
    window.setTestController = (connected, direction = 0) => {
      controller.axes[0] = direction;
      if (controller.connected === connected) return;
      controller.connected = connected;
      const event = new Event(connected ? 'gamepadconnected' : 'gamepaddisconnected');
      Object.defineProperty(event, 'gamepad', { value: controller });
      window.dispatchEvent(event);
    };
  });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Start game', exact: true }).tap();
  await page.locator('[data-character-id="xgod"]').tap();
  // An idle controller can be discovered on Chrome's first user interaction.
  await page.evaluate(() => window.setTestController(true));
  await page.getByRole('button', { name: 'Skip story', exact: true }).tap();
  const overlay = page.locator('.touch-controls');
  await overlay.waitFor();
  assert.equal(await overlay.getAttribute('data-touch-visible'), 'true', 'Idle controller leaves phone controls visible');

  await page.evaluate(() => window.setTestController(true, 1));
  await page.waitForFunction(() => document.querySelector('.touch-controls')?.dataset.touchVisible === 'false');
  await page.evaluate(() => window.setTestController(true, 0));
  await page.touchscreen.tap(300, 130);
  await page.waitForFunction(() => document.querySelector('.touch-controls')?.dataset.touchVisible === 'true');

  await page.evaluate(() => window.setTestController(true, -1));
  await page.waitForFunction(() => document.querySelector('.touch-controls')?.dataset.touchVisible === 'false');
  await page.evaluate(() => window.setTestController(false));
  await page.waitForFunction(() => document.querySelector('.touch-controls')?.dataset.touchVisible === 'true');
  console.log('PASS idle controller, active controller, touch takeover and disconnect on Pixel 7');
} finally {
  await browser.close();
}
