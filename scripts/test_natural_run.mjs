import { chromium } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.GAME_TEST_URL || "http://127.0.0.1:4405",
  out = "output/natural-run";
await fs.mkdir(out, { recursive: true });
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 850 } }),
  errors = [],
  results = [];
p.on("pageerror", (e) => errors.push(e.message));
await p.route("https://fonts.googleapis.com/**", (r) =>
  r.fulfill({ body: "", contentType: "text/css" })
);
const read = () => p.evaluate(() => JSON.parse(window.render_game_to_text())),
  step = (ms) => p.evaluate((ms) => window.advanceTime(ms), ms);
const heroes = process.env.RUN_HEROES?.split(",") || [
  "killer_klause",
  "killer_kai",
  "xgod",
  "zgod",
  "ezra",
  "barrett",
  "nico",
  "teleportation_c",
  "turkey_king",
  "shadow_kid",
  "elytron"
];
async function reset() {
  await p.keyboard.up("ArrowRight");
  await p.keyboard.up("c");
  await p.evaluate(() => window.__unknownPlatformerSetPlayerPosition(80, 520));
  await step(350);
}
try {
  for (const hero of heroes) {
    await p.goto(
      `${origin}/?autostart=1&capture=1&deterministic=1&unlockRoster=1&level=4&character=${hero}${hero === "turkey_king" ? "&code=allhailking" : hero === "killer_klause" ? "&code=SantaKisComing" : ""}`
    );
    await p.waitForFunction(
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
    await step(0);
    assert.equal((await read()).selectedCharacter.id, hero);
    await p.evaluate(() => window.__unknownPlatformerSpecialTest({ offsets: [] }));
    await reset();
    const feel = await p.evaluate(
      async (h) => (await import("/gameplay/platformerLevels.ts")).CHARACTER_FEEL[h],
      hero
    );
    const start = await read();
    await p.keyboard.down("ArrowRight");
    const running = [];
    for (let i = 0; i < 10; i++) {
      await step(100);
      running.push(await read());
      if (i === 5) await p.screenshot({ path: `${out}/${hero}-run.png` });
    }
    await p.keyboard.up("ArrowRight");
    await step(250);
    const stopped = await read(),
      distance = running.at(-1).player.x - start.player.x;
    const expected = feel.runSpeed * (1 - feel.runSpeed / feel.acceleration / 2);
    assert(
      Math.abs(distance - expected) < 20,
      `${hero} covers its intended ground distance: ${distance} vs ${expected}`
    );
    assert.equal(stopped.player.velocityX, 0);
    assert.deepEqual(stopped.failedAssets, []);
    await reset();
    const fireStart = await read();
    await p.keyboard.down("ArrowRight");
    await p.keyboard.down("c");
    await step(1000);
    const firing = await read();
    await p.keyboard.up("c");
    await p.keyboard.up("ArrowRight");
    assert(
      Math.abs(firing.player.x - fireStart.player.x - distance) < 12,
      `${hero} keeps moving while firing`
    );
    assert(
      firing.weapon.shotsFired > fireStart.weapon.shotsFired ||
        ["zgod", "ezra", "shadow_kid", "elytron"].includes(hero),
      `${hero} attacks during movement`
    );
    await reset();
    await p.keyboard.down("ArrowRight");
    await step(350);
    await p.keyboard.press("z");
    await step(150);
    const jumping = await read();
    assert(!jumping.player.grounded && jumping.player.velocityY < 0);
    assert(jumping.player.velocityX >= feel.runSpeed - 2, `${hero} retains forward travel in jump`);
    await p.keyboard.press("z");
    await step(100);
    const flip = await read();
    assert.equal(flip.movement.heroMobility.doubleJumps, 1);
    await p.keyboard.up("ArrowRight");
    await step(1500);
    await reset();
    await p.evaluate(() => window.__unknownPlatformerSetPlayerPosition(490, 520));
    await p.keyboard.down("ArrowRight");
    await step(500);
    const wallStart = await read();
    await step(400);
    const wallEnd = await read();
    assert(Math.abs(wallEnd.player.x - wallStart.player.x) <= 1);
    assert(
      Math.abs(wallEnd.runTravel.stride - wallStart.runTravel.stride) <= 1,
      "A wall cannot accumulate extra ground stride"
    );
    await p.keyboard.up("ArrowRight");
    // Start a turn in an unobstructed lane and confirm the committed skid releases.
    await reset();
    await p.keyboard.down("ArrowRight");
    await step(450);
    await p.keyboard.up("ArrowRight");
    await p.keyboard.down("ArrowLeft");
    await step(400);
    const turned = await read();
    assert(turned.player.velocityX < -feel.runSpeed * 0.9, `${hero} turns promptly`);
    await p.keyboard.up("ArrowLeft");
    await step(250);
    await p.keyboard.press("p");
    const paused = await read();
    assert.equal(paused.mode, "paused");
    await step(500);
    assert.deepEqual((await read()).player, paused.player, "Pause freezes movement");
    results.push({
      hero,
      distance,
      runSpeed: feel.runSpeed,
      movingAttack: true,
      jump: true,
      doubleJump: true,
      stop: true,
      turn: true,
      wall: true,
      pause: true,
      runTextures: [...new Set(running.map((s) => s.player.texture))],
      frames: [...new Set(running.map((s) => s.player.frame))]
    });
    console.log(
      "PASS " +
        hero +
        " travel " +
        distance +
        "px, moving attack, jump, double jump, stop, turn, wall and pause"
    );
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    out + "/" + (process.env.RUN_REPORT || "roster-results") + ".json",
    JSON.stringify({ passed: true, results, errors }, null, 2)
  );
} catch (e) {
  await p.screenshot({ path: out + "/failure.png" }).catch(() => {});
  await fs.writeFile(
    out + "/failure.json",
    JSON.stringify({ error: String(e), state: await read(), errors }, null, 2)
  );
  throw e;
} finally {
  await b.close();
}
