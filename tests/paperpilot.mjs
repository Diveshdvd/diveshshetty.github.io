import "./fixtures.mjs";
import { origin, url, server, requests } from "./serve.mjs";
import { chromium } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import JSZip from "jszip";
import sharp from "sharp";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || "/tmp/chromium",
  args: ["--disable-gpu", "--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1380, height: 860 },
  acceptDownloads: true,
});
const p = await context.newPage();
const problems = [],
  outside = [],
  errors = [];
const folder = "tests/fixtures/",
  results = "tests/results/";
mkdirSync(results, { recursive: true });
context.on("request", (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(origin + "/"))
    outside.push(r.url());
});
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("Page error", e.message.slice(0, 170));
});
p.on("console", (m) => {
  if (m.type() === "error") console.log("Console", m.text().slice(0, 180));
});
p.on("response", (r) => {
  if (r.status() >= 400) console.log("Failed asset", r.url());
});
p.setDefaultTimeout(15000);
const $ = (s) => p.locator(s).first();
const click = (s) =>
  $(s).evaluate((b) => {
    if (b instanceof HTMLElement) b.click();
  });
const action = (k) => click('[data-action="' + k + '"]');
const downloaded = async (selector) => {
  const event = p.waitForEvent("download");
  await $(selector).click();
  const file = await event;
  const data = readFileSync(await file.path());
  writeFileSync(results + file.suggestedFilename(), data);
  return data;
};
const draw = async (a, b, c, d) => {
  const target = $("#sheet canvas+canvas");
  await target.scrollIntoViewIfNeeded();
  const r = await target.boundingBox();
  await p.mouse.move(r.x + r.width * a, r.y + r.height * b);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * c, r.y + r.height * d, { steps: 6 });
  await p.mouse.up();
};
const password = "Test pass 234!";
let tested = 0;
async function test(id, files = "one.pdf", o = {}, opt = {}) {
  try {
    if (await p.locator("[data-action=home]").count()) {
      await action("home");
      if (await p.locator("[data-action=leave]").count()) await action("leave");
    }
    await click('[data-tool="' + id + '"]');
    await $("#pick").setInputFiles(files.split(",").map((f) => folder + f));
    await p.waitForFunction(
      () =>
        document.querySelector("#queue .file") &&
        !document.querySelector(".Reading"),
    );
    if (["edit", "sign", "redact"].includes(id)) {
      await $("#sheet canvas+canvas").waitFor();
      if (id === "edit") {
        for (const mode of [
          "Text",
          "Note",
          "Stamp",
          "Rectangle",
          "Circle",
          "Highlight",
          "Strike",
          "Underline",
          "Draw",
          "Arrow",
          "Signature",
          "Image",
        ]) {
          await click('[data-mode="' + mode + '"]');
          if (mode === "Image") {
            await $("#artfile").setInputFiles(folder + "photo.png");
            await p.waitForTimeout(100);
          }
          await draw(0.22, 0.1, 0.46, 0.19);
        }
        await click("#undo");
        await click("#redo");
      } else await draw(0.01, 0.025, 0.65, 0.17);
    }
    if (id === "forms") {
      await $('[data-field="0"]').fill("Test user");
      await $('[data-field="1"]').check();
    }
    if (id === "excel") await $("[data-table]").waitFor();
    if (id === "reorder") {
      await $('[data-page="3"]').waitFor();
      await $('[data-page="3"]').dragTo($('[data-page="1"]'));
      assert.equal(await $("[name=range]").inputValue(), "3, 1, 2");
    }
    if (id === "merge" && !opt.large) {
      await $('[data-file="1"]').dragTo($('[data-file="0"]'));
      assert.match(await $(".file").innerText(), /^multi/);
    }
    if (id === "metadata") await p.getByText("Sample Author").waitFor();
    for (const [key, value] of Object.entries(o)) {
      const el = $('[name="' + key + '"]');
      if (await el.evaluate((x) => x.tagName === "SELECT"))
        await el.selectOption(value);
      else await el.fill(value);
    }
    if (opt.large)
      console.log(
        "Heap before",
        await p.evaluate(() => performance.memory?.usedJSHeapSize),
      );
    await action("run");
    await $("#results h2").waitFor({ timeout: id === "ocr" ? 100000 : 35000 });
    const num = await p.locator("#results .result").count();
    if (opt.fail) {
      assert.equal(num, 0);
      assert(await p.locator("#queue .Failed").count());
      console.log("PASS expected rejection", id);
      return;
    }
    if (!num) throw Error(await $("#results").innerText());
    if (opt.total) assert.equal(num, opt.total);
    const output = await downloaded("#results .result [data-action=save]");
    if (opt.pdf) {
      const doc = await PDFDocument.load(output, { updateMetadata: false });
      assert.equal(doc.getPageCount(), opt.pdf);
      const first = doc.getPage(0);
      if (id === "rotate") assert.equal(first.getRotation().angle, 90);
      if (id === "crop") assert.equal(first.getCropBox().width, 540);
      if (id === "forms")
        assert.equal(doc.getForm().getTextField("Name").getText(), "Test user");
      if (id === "flatten") assert.equal(doc.getForm().getFields().length, 0);
      if (id === "metadata") assert(!doc.getAuthor());
    }
    if (opt.large)
      console.log(
        "Heap after",
        await p.evaluate(() => performance.memory?.usedJSHeapSize),
      );
    if (id === "protect") {
      assert(output.includes(Buffer.from("/Encrypt")));
      writeFileSync(folder + "protected.pdf", output);
    }
    if (id === "word") {
      writeFileSync(folder + "output.docx", output);
      assert(
        (
          await (
            await JSZip.loadAsync(output)
          )
            .file("word/document.xml")
            .async("string")
        ).includes("Science"),
      );
    }
    if (id === "excel" && !o.format) {
      writeFileSync(folder + "output.xlsx", output);
      assert((await JSZip.loadAsync(output)).file("xl/worksheets/sheet2.xml"));
    }
    if (id === "ocr") {
      if (!o.lang) assert.match(output.toString(), /LOCAL DOCUMENT/i);
      const data = await downloaded(
        "#results .result:nth-of-type(3) [data-action=save]",
      );
      const scanned = await PDFDocument.load(data);
      assert.equal(scanned.getPageCount(), files.includes(",") ? 1 : 2);
      if (files === "scan.pdf")
        assert.equal(scanned.getPage(0).getWidth(), 600);
    }
    if (id === "compare") assert(num >= 2);
    if (id === "compress") {
      await action("qualityView");
      await p.locator("#qualityView canvas").nth(1).waitFor();
      await action("close");
    }
    if (id === "text") assert.match(output.toString(), /one Page 1/);
    if (id === "split" || opt.zip) {
  const zipButton = $('[data-action=zip]');

  // First click prepares the ZIP.
  await zipButton.click();

  // Wait until the ZIP is ready.
  await p.waitForFunction(
    () =>
      document.querySelector('[data-action=zip]')
        ?.textContent.trim() === "Download ZIP",
  );

  // Second click performs the actual browser download.
  const data = await downloaded("[data-action=zip]");

  assert.equal(
    Object.keys(
      (await JSZip.loadAsync(data, { checkCRC32: true })).files,
    ).length,
    num,
  );
}
    if (["scale", "turn", "trim", "convert", "quality"].includes(id)) {
      const m = await sharp(output).metadata();
      if (id === "turn") assert.equal(m.width, 720);
      if (id === "trim") assert.equal(m.width, 1080);
      if (id === "scale") assert.equal(m.width, 560);
      if (o.format)
        assert.equal(m.format, o.format.toLowerCase().replace("jpg", "jpeg"));
    }
    if (opt.mixed) assert(await p.locator("#queue .Failed").count());
    console.log(
      "PASS",
      id,
      files,
      o.mode || o.format || "",
      num,
      output.length,
    );
    tested++;
  } catch (e) {
    const m = [
      id,
      files,
      e.message.slice(0, 230),
      await $("#queue")
        .innerText({ timeout: 500 })
        .catch(() => ""),
    ];
    console.log("FAIL", ...m);
    problems.push(m);
  }
}
try {
  await p.goto(url);
  console.log("Browser", browser.version());
  const count = await p.locator("#directory .tool").count();
  console.log("Tools", count);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 860 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow at " + width,
    );
  }
  await $("#search").fill("merge");
  assert.equal(await p.locator(".tool").count(), 1);
  await $("#search").fill("");
  await action("offline");
  await p.waitForFunction(
    () =>
      /Offline ready|Install app/.test(
        document.querySelector("#offline").innerText,
      ),
    null,
    { timeout: 100000 },
  );
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  });
  const before = requests.length;
  await p.reload();
  console.log("Testing offline after", before, "static requests");
  await test("merge", "one.pdf,multi.pdf", {}, { pdf: 4 });
  await test("split", "multi.pdf", {}, { pdf: 1, total: 3 });
  await test(
    "split",
    "multi.pdf",
    { mode: "Page ranges", range: "1-2,3" },
    { pdf: 2, total: 2 },
  );
  await test(
    "split",
    "multi.pdf",
    { mode: "Split after pages", range: "1" },
    { pdf: 1, total: 2 },
  );
  for (const [id, n] of [
    ["extract", 1],
    ["delete", 2],
    ["duplicate", 4],
    ["rotate", 3],
    ["crop", 3],
    ["reorder", 3],
    ["blank", 4],
    ["resize", 3],
    ["background", 3],
  ])
    await test(
      id,
      "multi.pdf",
      ["duplicate", "delete", "extract"].includes(id) ? { range: "2" } : {},
      { pdf: n },
    );
  for (const id of ["forms", "flatten"])
    await test(id, "form.pdf", {}, { pdf: 1 });
  for (const id of ["edit", "sign", "redact", "mark", "number", "metadata"])
    await test(id, "one.pdf", {}, { pdf: 1 });
  await test("protect", "one.pdf", { password });
  await test(
    "unlock",
    "protected.pdf",
    { password: "incorrect" },
    { fail: true },
  );
  await test("unlock", "protected.pdf", { password }, { pdf: 1 });
  await test("compare", "one.pdf,multi.pdf");
  await test("compress", "image.pdf", {}, { pdf: 1 });
  await test(
    "compress",
    "image.pdf",
    { mode: "Rasterise pages", preset: "Strong" },
    { pdf: 1 },
  );
  await test("repair", "damaged.pdf", {}, { pdf: 1 });
  await test("repair", "bad.pdf", {}, { fail: true });
  await test("word", "table.pdf");
  await test("excel", "table.pdf", {}, { total: 1 });
  await test("excel", "table.pdf", { format: "CSV" }, { total: 2 });
  await test("slides", "table.pdf");
  await test("slides", "table.pdf", { mode: "Editable text + page image" });
  await test("docin", "output.docx");
  await test("sheetin", "output.xlsx");
  await test("webin", "test.html");
  await test("create", "note.txt");
  await test("html");
  await test("text");
  await test(
    "render",
    "multi.pdf",
    { range: "1-2", format: "PNG" },
    { total: 2 },
  );
  await test("render", "one.pdf");
  await test("embedded", "image.pdf");
  for (const id of ["quality", "scale", "trim", "turn", "imageinfo", "id"])
    await test(id, "photo.png", id === "scale" ? { width: "560" } : {});
  await test(
    "convert",
    "photo.jpg,photo.png",
    { format: "WebP" },
    { total: 2, zip: true },
  );
  await test("convert", "photo.jpg", { format: "PNG" });
  await test("convert", "photo.png", { format: "JPG" });
  await test("photos", "photo.png,photo.jpg", {}, { pdf: 2 });
  await test("sheet", "photo.png,photo.jpg", {}, { pdf: 1 });
  await test(
    "rotate",
    "bad.pdf,one.pdf",
    {},
    { pdf: 1, total: 1, mixed: true },
  );
  await test("merge", "one.pdf,large.pdf", {}, { pdf: 501, large: true });
  await test("ocr", "scan.pdf", {}, { total: 2 });
  await test("ocr", "photo.jpg,photo.png", {}, { total: 4 });
  await test("ocr", "scan.pdf", { lang: "eng+hin" }, { total: 2 });
  await test("ocr", "scan.pdf", { lang: "eng+mar" }, { total: 2 });
  console.log(
    "Passed",
    tested,
    "Failed",
    problems.length,
    "Network requests after offline",
    requests.length - before,
    "External",
    outside.length,
  );
  assert.deepEqual(outside, []);
  assert.equal(requests.length, before);
  assert(
    requests.every(([method, path]) => method === "GET" && !path.includes("?")),
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
  server.close();
}
