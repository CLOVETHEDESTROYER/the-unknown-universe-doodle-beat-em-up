import { chromium, webkit, devices } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.GAME_TEST_URL || "http://127.0.0.1:4191";
const out = "output/flow-sprite-review";
await fs.mkdir(out, { recursive: true });
const report = { stories: [], heroes: [], errors: [] };
const reportName = process.env.REVIEW_STORIES_ONLY
  ? "story-report"
  : process.env.REVIEW_HEROES_ONLY
    ? "heroes-report"
    : "report";
const browser = await webkit.launch({ headless: true });
try {
  for (const device of process.env.REVIEW_HEROES_ONLY
    ? []
    : ["iPad Pro 11", "iPad Pro 11 landscape"]) {
    const context = await browser.newContext({ ...devices[device], deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.route("https://fonts.googleapis.com/**", (r) =>
      r.fulfill({ body: "", contentType: "text/css" })
    );
    page.on("pageerror", (e) => report.errors.push(e.message));
    await page.goto(origin + "/?capture=1");
    await page.getByRole("button", { name: "Start game", exact: true }).click();
    await page.locator('[data-character-id="xgod"]').click();
    for (let i = 0; i < 6; i++) {
      await page.waitForFunction(
        () =>
          window.render_game_to_text &&
          JSON.parse(window.render_game_to_text()).mode === "campaign-story"
      );
      await page.waitForFunction(() => {
        const img = document.querySelector(".campaign-story-art img");
        return img?.complete && img.naturalWidth > 0;
      });
      const data = await page.locator(".campaign-story-art img").evaluate((img) => {
        const box = (el) => {
          const b = el.getBoundingClientRect();
          return { x: b.x, y: b.y, width: b.width, height: b.height };
        };
        return {
          src: img.currentSrc,
          loaded: img.complete && img.naturalWidth > 0,
          natural: [img.naturalWidth, img.naturalHeight],
          image: box(img),
          art: box(img.parentElement),
          story: box(img.closest("section")),
          state: JSON.parse(window.render_game_to_text())
        };
      });
      report.stories.push({ device, index: i, ...data });
      assert(data.loaded, `${device}: opening panel ${i + 1} is visible`);
      await page.screenshot({ path: `${out}/${device.replaceAll(" ", "-")}-story-${i}.png` });
      if (i < 5) await page.getByRole("button", { name: "Next story image", exact: true }).click();
    }
    await context.close();
  }
} finally {
  await browser.close();
  await fs.writeFile(`${out}/${reportName}.json`, JSON.stringify(report, null, 2));
}

const chrome = await chromium.launch({ headless: true });
try {
  for (const hero of process.env.REVIEW_STORIES_ONLY
    ? []
    : ["xgod", "killer_kai", "zgod", "killer_klause", "ezra"]) {
    const context = await chrome.newContext({ viewport: { width: 1280, height: 800 } }),
      page = await context.newPage();
    await page.route("https://fonts.googleapis.com/**", (r) =>
      r.fulfill({ body: "", contentType: "text/css" })
    );
    page.on("pageerror", (e) => report.errors.push(`${hero}: ${e.message}`));
    await page.goto(`${origin}/?autostart=1&capture=1&unlockRoster=1&character=${hero}`);
    await page.waitForFunction(
      () => {
        try {
          return JSON.parse(window.render_game_to_text()).player?.grounded;
        } catch {
          return false;
        }
      },
      {},
      { timeout: 60000 }
    );
    const read = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
    await page.evaluate(() => {
      window.__unknownPlatformerSpecialTest({ offsets: [] });
      window.__unknownPlatformerSetPlayerPosition(90, 480);
    });
    async function sample(label, ms = 2400) {
      const data = await page.evaluate(
        (ms) =>
          new Promise((resolve) => {
            const start = performance.now(),
              trace = [],
              poses = new Map();
            const tick = () => {
              const s = JSON.parse(window.render_game_to_text()),
                p = s.player;
              if (p.x > 330) window.__unknownPlatformerSetPlayerPosition(90, 480);
              trace.push({
                t: Math.round(performance.now() - start),
                ...p,
                mobility: s.movement?.heroMobility
              });
              const mobility = s.movement?.heroMobility;
              const key = mobility?.texture
                ? mobility.texture + "-" + mobility.frame
                : p.texture + "-" + p.frame;
              if (!poses.has(key)) {
                const c = document.createElement("canvas");
                c.width = 420;
                c.height = 500;
                c.getContext("2d").drawImage(
                  document.querySelector("canvas"),
                  p.x - 160,
                  p.bodyBottom - 325,
                  420,
                  500,
                  0,
                  0,
                  420,
                  500
                );
                poses.set(key, c.toDataURL());
              }
              if (performance.now() - start < ms) requestAnimationFrame(tick);
              else resolve({ trace, poses: [...poses] });
            };
            requestAnimationFrame(tick);
          }),
        ms
      );
      for (const [key, png] of data.poses)
        await fs.writeFile(
          `${out}/${hero}-${label}-${key}.png`,
          Buffer.from(png.split(",")[1], "base64")
        );
      return { label, trace: data.trace, poses: data.poses.map(([key]) => key) };
    }
    const evidence = { hero, initial: await read(), samples: [] };
    await page.screenshot({ path: `${out}/${hero}-idle.png` });
    await page.keyboard.down("ArrowRight");
    evidence.samples.push(await sample("run"));
    await page.keyboard.up("ArrowRight");
    await page.waitForTimeout(250);
    await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(90, 480));
    await page.keyboard.down("ArrowRight");
    await page.keyboard.down("c");
    evidence.samples.push(await sample("run-fire"));
    await page.keyboard.up("c");
    await page.keyboard.up("ArrowRight");
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__unknownPlatformerSetPlayerPosition(160, 480));
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).player.grounded);
    await page.keyboard.press("z");
    await page.waitForFunction(() => !JSON.parse(window.render_game_to_text()).player.grounded);
    await page.waitForTimeout(100);
    await page.keyboard.press("z");
    evidence.samples.push(await sample("double-jump", 1500));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${hero}-landed.png` });
    evidence.final = await read();
    report.heroes.push(evidence);
    console.log(hero, evidence.samples.map((s) => `${s.label}:${s.poses.length}`).join(" "));
    assert.deepEqual(evidence.final.failedAssets, [], `${hero}: no missing gameplay art`);
    if (hero === "killer_kai") {
      assert(
        evidence.samples[1].poses.every((key) => key.startsWith("kai_movement-")||key.startsWith("motion_killer_kai_cannon-")),
        "Kai keeps moving legs while firing"
      );
      assert(
        evidence.final.weapon.shotsFired > evidence.initial.weapon.shotsFired,
        "The moving cannon still fires"
      );
    }
    assert(
      evidence.samples[2].trace.some((frame) => frame.mobility?.doubleJumps === 1),
      `${hero}: second jump is exercised`
    );
    await context.close();
  }
  assert.deepEqual(report.errors, [], "No browser runtime errors");
} finally {
  await chrome.close();
  await fs.writeFile(`${out}/${reportName}.json`, JSON.stringify(report, null, 2));
}
