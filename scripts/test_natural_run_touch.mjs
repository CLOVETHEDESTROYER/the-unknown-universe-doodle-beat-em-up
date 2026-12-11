import { webkit, devices } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
await fs.mkdir("output/natural-run", { recursive: true });
const b = await webkit.launch({ headless: true }),
  p = await b.newPage({ ...devices["iPad Pro 11 landscape"] }),
  errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await p.route("https://fonts.googleapis.com/**", (r) =>
  r.fulfill({ body: "", contentType: "text/css" })
);
const step = (ms) => p.evaluate((ms) => window.advanceTime(ms), ms),
  read = () => p.evaluate(() => JSON.parse(window.render_game_to_text()));
async function pointer(node, type, id) {
  const box = await node.boundingBox();
  assert(box);
  await node.dispatchEvent(type, {
    pointerId: id,
    pointerType: "touch",
    isPrimary: id === 1,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: box.x + box.width / 2,
    clientY: box.y + box.height / 2
  });
}
try {
  await p.goto(
    `${process.env.GAME_TEST_URL || "http://127.0.0.1:4405"}/?autostart=1&capture=1&deterministic=1&unlockRoster=1&level=4&character=killer_klause&code=SantaKisComing`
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
  await p.evaluate(() => {
    window.__unknownPlatformerSpecialTest({ offsets: [] });
    window.__unknownPlatformerSetPlayerPosition(80, 520);
  });
  await step(300);
  const initial = await read(),
    right = p.locator('[data-touch-control="right"]'),
    fire = p.locator('button[data-touch-control="shoot"]'),
    jump = p.locator('button[data-touch-control="jump"]');
  await pointer(right, "pointerdown", 1);
  await pointer(fire, "pointerdown", 2);
  await step(650);
  const run = await read();
  assert(run.player.x - initial.player.x > 190);
  assert(run.weapon.shotsFired > initial.weapon.shotsFired);
  await p.screenshot({ path: "output/natural-run/ipad-klause-running-fire.png" });
  await pointer(fire, "pointerup", 2);
  await pointer(jump, "pointerdown", 3);
  await step(20);
  await pointer(jump, "pointerup", 3);
  await step(120);
  await pointer(jump, "pointerdown", 3);
  await step(20);
  await pointer(jump, "pointerup", 3);
  await step(120);
  const airborne = await read();
  assert.equal(airborne.movement.heroMobility.doubleJumps, 1);
  assert(airborne.killerKlause.helpers.avatars.every((e) => e.visible));
  await p.screenshot({ path: "output/natural-run/ipad-klause-flip.png" });
  await pointer(right, "pointerup", 1);
  await step(1600);
  assert.equal((await read()).player.velocityX, 0);
  assert.deepEqual(errors, []);
  await fs.writeFile(
    "output/natural-run/ipad-results.json",
    JSON.stringify(
      {
        passed: true,
        touchDistance: run.player.x - initial.player.x,
        heldFire: true,
        doubleJump: true,
        helpersVisible: true,
        releasedControls: true,
        errors
      },
      null,
      2
    )
  );
  console.log(
    "PASS WebKit iPad held movement and fire, double-jump/elf animation, release and stop"
  );
} finally {
  await b.close();
}
