import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const base = "/engineering/paperpilot/demo/",
  root = "dist" + base;
const html = readFileSync(root + "index.html", "utf8");
const assets = new Set([
  base,
  ...readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() &&
        !f.name.includes("LICENSE") &&
        !["index.html", "sw.js"].includes(f.name),
    )
    .map((f) =>
      (f.parentPath + "/" + f.name)
        .replaceAll("\\", "/")
        .replace(/^dist/, "")
        .replaceAll("//", "/"),
    ),
]);
for (const m of html.matchAll(/(?:href|src)="(\/_astro\/[^"]+)"/g)) {
  assets.add(m[1]);
  if (m[1].endsWith(".css"))
    for (const u of readFileSync("dist" + m[1], "utf8").matchAll(
      /url\(["']?(\/_astro\/[^"')]+)/g,
    ))
      assets.add(u[1]);
}
const hash = createHash("sha256");
for (const url of assets)
  hash
    .update(url)
    .update(readFileSync("dist" + url + (url === base ? "index.html" : "")));
writeFileSync(
  root + "sw.js",
  'const version="pp-' +
    hash.digest("hex").slice(0, 16) +
    '", paths=' +
    JSON.stringify([...assets]) +
    ";\n" +
    readFileSync("paperpilot/service-worker.js", "utf8"),
);
