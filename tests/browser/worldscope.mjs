import { origin, launch, server } from "./start.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const b = await launch();
const demo = "/engineering/worldscope/demo/";
const sizes = [320, 360, 390, 600, 768, 940, 941, 1041, 1141, 1440];
try {
  const ctx = await b.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
    acceptDownloads: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(16000);
  await p.route("https://**", (r) => r.abort());
  const go = async (path) => {
    assert.equal((await p.goto(origin + path)).status(), 200);
  };
  const click = (id) => p.click("#ws-" + id);
  const text = (id) => p.innerText("#ws-" + id);
  const wait = (id) => p.waitForSelector("#ws-" + id);
  const layer = (i) => p.click('[data-layer="' + i + '"]');
  const fits = async () => {
    const info = await p.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const nav = rect("#nav"),
        contact = rect(".bar .contact"),
        logo = rect(".brand"),
        toggle = rect("#theme-switch");
      return [
        document.documentElement.scrollWidth - innerWidth,
        Math.abs(logo.y + logo.height / 2 - toggle.y - toggle.height / 2),
        nav.width
          ? Math.max(nav.right - contact.left, logo.right - nav.left)
          : 0,
      ];
    });
    assert(
      info.every((i) => i <= 1),
      p.url() +
        " " +
        JSON.stringify(p.viewportSize()) +
        " overflow/alignment " +
        info,
    );
  };
  await go("/");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
  await p.focus("#theme-switch");
  await p.keyboard.press("Enter");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
  for (const width of sizes) {
    await p.setViewportSize({ width, height: 920 });
    await fits();
  }
  await go("/engineering/");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
  await p.click('[aria-label="Explore WorldScope"]');
  await p.click(".pagehead .button");
  await wait("place img");
  assert.equal(p.url(), origin + demo);
  await p.reload();
  await wait("place img");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "light");
  await p.click("#theme-switch");
  for (const width of sizes) {
    await p.setViewportSize({ width, height: 920 });
    await fits();
  }
  console.log(
    "Theme, keyboard, persisted state, project navigation and widths passed",
  );
  await click("flat");
  await p.waitForTimeout(380);
  const map = p.locator("#ws-map");
  const box = await map.boundingBox();
  await map.click({ position: { x: box.width * 0.375, y: box.height * 0.56 } });
  assert.equal(await text("place"), "Brazil");
  await click("globe");
  const coords = await text("coordinates");
  await map.focus();
  await p.keyboard.press("ArrowLeft");
  await p.waitForTimeout(230);
  assert.notEqual(await text("coordinates"), coords);
  await click("in");
  await click("out");
  await click("reset");
  await p.fill("#ws-search", "Tokyo");
  await p.keyboard.press("Enter");
  assert.equal(await text("place"), "Japan");
  await click("save");
  await p.reload();
  await wait("place img");
  await click("saved");
  await p.click("[data-code=JPN]");
  assert.equal(await text("place"), "Japan");
  await layer(3);
  await p.selectOption("#ws-compare", "BRA");
  await p.focus("#ws-year");
  await p.keyboard.press("Home");
  assert.equal(await text("date"), "2000");
  assert((await text("change")).includes("Brazil"));
  await click("play");
  await p.waitForFunction(
    () => document.querySelector("#ws-date").textContent !== "2000",
  );
  await click("play");
  await click("share");
  const link = await p.evaluate(() => navigator.clipboard.readText());
  assert(
    link.includes("compare=BRA") &&
      link.includes("place=JPN") &&
      link.includes("layer=forest"),
  );
  await p.goto(link);
  await wait("place img");
  assert.equal(await p.inputValue("#ws-compare"), "BRA");
  await click("table");
  const done = p.waitForEvent("download");
  await click("export");
  const file = await done;
  assert(readFileSync(await file.path(), "utf8").includes("AG.LND.FRST.ZS"));
  await p.keyboard.press("Escape");
  console.log(
    "Globe controls, map selection, search, bookmarks, timeline, comparison, share and export passed",
  );
  await layer(5);
  await wait("events button");
  assert.match(await text("feed"), /Saved week ending/);
  await p.selectOption("#ws-strength", "5");
  assert(
    (await p.locator("#ws-events button b").allTextContents()).every(
      (s) => +s.split(" ")[1] >= 5,
    ),
  );
  await p.locator("#ws-events button").last().click();
  assert((await text("detail")).includes("km deep"));
  await layer(0);
  assert((await text("weather")).includes("unavailable"));
  await p.setViewportSize({ width: 320, height: 720 });
  for (const name of ["Central African Republic", "United States", "UK"]) {
    await p.fill("#ws-search", name);
    await p.keyboard.press("Enter");
    await fits();
  }
  assert.equal(await text("place"), "United Kingdom");
  await p.click(".toggle");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("#nav").isVisible(), false);
  assert.deepEqual(errors, []);
  console.log(
    "Earthquake fallback, magnitude, details, weather failure and narrow-screen navigation passed",
  );
} finally {
  await b.close();
  server.close();
}
