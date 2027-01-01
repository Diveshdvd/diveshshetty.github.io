import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { extname, resolve } from "node:path";
export const requests = [];
export const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  requests.push([req.method, req.url]);
  const path = resolve(
    "dist",
    "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""),
  );
  if (!path.startsWith(resolve("dist") + "/") || !existsSync(path)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".wasm": "application/wasm",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
  };
  res.writeHead(200, {
    "Content-Type": types[extname(path)] || "application/octet-stream",
  });
  res.end(readFileSync(path));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
export const origin = "http://127.0.0.1:" + server.address().port;
export const url = origin + "/engineering/paperpilot/demo/";
