import { chromium } from "playwright-core";
import { server, url, origin, requests } from "./serve.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/tmp/chromium",
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
page.setDefaultTimeout(30000);
const first = (s) => page.locator(s).first();
const outsider = [];
page.on("request", (r) => {
  if (r.url().startsWith("http") && !r.url().startsWith(origin + "/"))
    outsider.push(r.url());
});
const fits = async (label) => {
  await page.evaluate(() => document.fonts.ready);
  const length = await page.evaluate(() => [
    innerWidth,
    document.documentElement.scrollWidth,
  ]);
  console.log(label, length);
  assert(length[1] <= length[0] + 1);
};
try {
  await page.goto(origin + "/engineering/");
  await fits("Engineering mobile");
  await page.locator('[aria-label="Explore PaperPilot"]').click();
  await fits("Case study mobile");
  await page.getByText("Launch PaperPilot").click();
  await first(".tool").waitFor();
  assert.equal(page.url(), url);
  await fits("Workspace mobile");
  await first("[data-tool=edit]").click();
  await first("#pick").setInputFiles("tests/fixtures/one.pdf");
  await first("#sheet canvas").waitFor();
  await fits("Editor mobile");
  await first("#sheet canvas+canvas").tap();
  await first("[data-action=run]").click();
  await first("#results .result").waitFor();
  await fits("Output mobile");
  await first("[data-action=view]").click();
  await first("#review canvas").waitFor();
  await first("[data-action=close]").click();
  await first("[data-action=home]").click();
  await first("#hamburger").click();
  await first('#nav [data-cat="1"]').click();
  await first("[data-tool=rotate]").click();
  await first("#pick").setInputFiles([
    "tests/fixtures/large.pdf",
    "tests/fixtures/one.pdf",
  ]);
  await page.waitForFunction(
    () => document.querySelectorAll(".Ready").length === 2,
  );
  await page.evaluate(() => {
    document.querySelector('[data-action="run"]').click();
    document.querySelector('[data-action="pause"]').click();
  });
  await page.getByText("Queue paused").waitFor({ timeout: 60000 });
  await first("[data-action=cancel]").click();
  await first(".Cancelled").waitFor();
  await first("[data-action=retry]").click();
  await page.waitForFunction(
    () => document.querySelectorAll(".Done").length === 2,
  );
  await fits("Retry mobile");
  await first("#bar .download").click();
  await first("#modal .result").waitFor();
  assert.equal(await page.locator("#modal .result").count(), 3);
  await first("#modal [data-action=clear]").click();
  await first("[data-action=confirm]").click();
  await first(".hero").waitFor();
  assert.equal(await first("#total").textContent(), "0");
  assert.deepEqual(outsider, []);
  assert(requests.every(([method]) => method === "GET"));
  console.log(
    "PASS mobile editor, preview, pause, cancel, retry, download manager, clear, network",
  );
} finally {
  await browser.close();
  server.close();
}
