import { build } from "esbuild";
import { mkdirSync, rmSync, cpSync, writeFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
const out = "public/engineering/paperpilot/demo";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const copy = (src, target = src.split("/").pop()) =>
  cpSync(src, out + "/" + target, { recursive: true });
for (const name of ["plane.svg", "flight.svg", "fonts", "q-worker.js"])
  copy("paperpilot/" + name);
for (const name of [
  "standard_fonts",
  "cmaps",
  "wasm",
  "iccs",
  "build/pdf.worker.min.mjs",
])
  copy("node_modules/pdfjs-dist/" + name);
for (const name of ["qpdf.js", "qpdf.wasm"])
  copy("node_modules/@jspawn/qpdf-wasm/" + name);
copy("node_modules/tesseract.js/dist/worker.min.js");
for (const f of readdirSync("node_modules/tesseract.js-core").filter((f) =>
  f.endsWith(".wasm.js"),
))
  copy("node_modules/tesseract.js-core/" + f);
for (const code of ["eng", "hin", "mar"])
  copy(
    "node_modules/@tesseract.js-data/" +
      code +
      "/4.0.0_best_int/" +
      code +
      ".traineddata.gz",
  );
for (const mod of [
  "@jspawn/qpdf-wasm",
  "tesseract.js",
  "tesseract.js-core",
  "lucide",
  "pdfjs-dist",
  "pdf-lib",
  "@pdf-lib/fontkit",
  "jszip",
  "exceljs",
  "docx",
  "pptxgenjs",
  "exifr",
  "parse5",
  "@tesseract.js-data/eng",
  "@tesseract.js-data/hin",
  "@tesseract.js-data/mar",
]) {
  const path = "node_modules/" + mod;
  for (const f of readdirSync(path).filter((f) =>
    /^(license|licence|notice|copyright)/i.test(f),
  ))
    copy(path + "/" + f, "notices/" + mod.replace("/", "-") + "-" + f + ".txt");
}
const icons = [];
for (const size of [192, 512]) {
  const src = "icon-" + size + ".png";
  await sharp("paperpilot/plane.svg")
    .resize(size)
    .png()
    .toFile(out + "/" + src);
  icons.push({ src, sizes: size + "x" + size, type: "image/png" });
}
writeFileSync(
  out + "/app.webmanifest",
  JSON.stringify({
    name: "PaperPilot",
    short_name: "PaperPilot",
    start_url: "./",
    scope: "./",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#f75520",
    icons,
  }),
);
await build({
  entryPoints: ["paperpilot/app.js", "paperpilot/pages.ts"],
  outdir: out,
  format: "esm",
  splitting: true,
  platform: "browser",
  bundle: true,
  minify: true,
  target: "es2022",
  legalComments: "linked",
  define: { "process.env.NODE_ENV": '"production"' },
});
