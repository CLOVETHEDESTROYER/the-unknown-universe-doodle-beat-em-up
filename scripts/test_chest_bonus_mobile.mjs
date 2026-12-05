import { webkit } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const out = "output/chest-bonus-expansion";
await fs.mkdir(out, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", port: 4395, strictPort: true },
  logLevel: "error"
});
await server.listen();
const browser = await webkit.launch({ headless: true });
try {
  for (const [name, width, height] of [
    ["phone", 390, 844],
    ["ipad", 1024, 768]
  ]) {
    const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        reducedMotion: "reduce"
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://fonts.googleapis.com/**", (r) =>
      r.fulfill({ body: "", contentType: "text/css" })
    );
    await page.goto("http://127.0.0.1:4395/?capture=1");
    await page.evaluate(async () => {
      const { emptyWallet } = await import("/gameplay/levelRewards.ts");
      const { DISCOVERIES } = await import("/gameplay/chestDiscoveries.ts");
      localStorage.setItem(
        "unknownUniverse.wallet.v1",
        JSON.stringify({
          ...emptyWallet(),
          gold: 1000,
          discoveries: Object.fromEntries(DISCOVERIES.map((d) => [d.id, 1]))
        })
      );
    });
    await page.reload();
    await page.getByLabel("Shop wallet", { exact: true }).click();
    await page.getByRole("button", { name: /^Your inventory/ }).click();
    await page.getByLabel("Character Journal reward", { exact: true }).selectOption("ezra");
    await page.getByRole("button", { name: "Redeem Character Journal", exact: true }).click();
    assert(await page.getByText("Ezra · Hellfire Warrior", { exact: true }).isVisible());
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "No horizontal overflow"
    );
    await page.screenshot({ path: `${out}/${name}-inventory.png`, fullPage: true });
    await page.getByRole("button", { name: "Redeem Target Arena Key", exact: true }).click();
    for (let i = 0; i < 12; i++)
      await page.getByRole("button", { name: "Glowing target", exact: true }).click();
    await page.screenshot({ path: `${out}/${name}-arena.png` });
    await page.getByRole("button", { name: "Collect challenge reward", exact: true }).click();
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem("unknownUniverse.wallet.v1")).gold),
      1250
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    "PASS WebKit phone/iPad chest inventory, choice redemption, challenge completion, reduced motion and responsive layout"
  );
} finally {
  await browser.close();
  await server.close();
}
