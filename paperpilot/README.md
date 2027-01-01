# PaperPilot

**Every document. Every tool. One workspace.**

PaperPilot is the third Engineering project in Divesh Shetty’s Astro portfolio. Open **Engineering → PaperPilot → Open PaperPilot** or visit `/engineering/paperpilot/demo/`. The project page at `/engineering/paperpilot/` describes the design and links to the application.

## Try it locally

With Node 24.14 or later, run these commands at the portfolio root.

```sh
npm ci
npm run verify
npm run preview
```

Open the local URL printed by Astro and append `engineering/paperpilot/demo/`. For the supplied production snapshot, any static server serving the **contents of dist at the site root** works. For example, run `python3 -m http.server 8000 --directory dist`, then open [PaperPilot on localhost](http://localhost:8000/engineering/paperpilot/demo/). The browser needs HTTP or HTTPS for modules and workers. Double-clicking index.html in a file manager will not launch the application.

1. Choose Merge PDF. Add `tests/fixtures/one.pdf` and `tests/fixtures/multi.pdf`.
2. Move the three-page PDF to the top. Merge, open the eye icon and check the first and last page. Download the four-page PDF.
3. Choose Scan & OCR and add `tests/fixtures/scan.pdf`. The result includes editable text and a searchable PDF. Review the text before using it.
4. Try Protect PDF with an expendable test password. The bundled `protected.pdf` test fixture uses the public test password `Test pass 234!`. Never reuse it.
5. Use **Clear workspace** to discard the current tab's data. Save any wanted downloads first.

## Offline use

Select **Use offline** while online. Wait for **Offline ready**, then reopen the same application URL in the same browser profile. The initial cache includes the app, local fonts, PDF workers, WebAssembly, character maps and OCR language packs. Allow about 40 MB plus browser overhead. Install through the browser's app menu where supported. On phones the offline button is the cloud icon. A private session, site-data cleanup or browser eviction can remove the cache. Re-enable offline use while connected if needed.

The cache contains static files. Originals, results, pasted text and signatures stay in tab memory. Downloaded files and text copied to the system clipboard are outside the app. Clear browser site data to remove cached app assets. Use a trusted browser and review important results. No document editor can control browser extensions, backups, print queues or a compromised device.

## Development and deployment

- `npm run dev` prepares local bundles and starts Astro. Rerun `node paperpilot/build.mjs` after changing browser scripts during development. Use the production preview for service worker tests.
- `npm run verify` checks Astro and TypeScript, runs the production build including both npm lifecycle hooks, and runs the portfolio tests.
- `CHROME_BIN=/absolute/path/to/chromium npm run test:pilot` regenerates synthetic fixtures, launches Chromium, tests the production build and writes temporary results under tests/results. The browser executable is a test dependency. Visitors need no additional installation.
- `python3 tests/inspect_outputs.py` checks files separately after the browser test. This optional check uses PyMuPDF. The website has no Python dependency.
- The original Pages workflow, CNAME and domain-root routing remain in place. Commit the source, lockfile, `paperpilot/`, tests and thumbnail to the existing repository. Generated public application bundles are ignored by Git and rebuilt on CI. Deploy only `dist/` for manual hosting. Serve .mjs as JavaScript and .wasm as application/wasm. Never publish tests, sample passwords or internal QA folders as website assets.
- [Architecture](ARCHITECTURE.md) · [Feature support and limits](SUPPORT.md) · [Validation record](QA.md)
