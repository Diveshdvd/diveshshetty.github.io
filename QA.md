# Release verification · WorldScope

## Production checks

Use Node 24.14 or a later 24.x release. Run `npm ci` followed by `npm run verify`. The supplied GitHub workflow uses these checks. The release passed Astro type checking and nine test groups. The production crawl found 17 canonical pages, four compatibility documents, a noindex 404, the original domain, local assets, the RSS feed and the matching sitemap. The catalogue and project navigation contain WorldScope, API Studio and PaperPilot.

The release preserves the original portrait and all four essays. Local JSON-LD expansion covered all 17 routes. The audit folder contains the updated page metadata, verification results and a launch guide. Lighthouse scores in that guide and the performance CSVs are historical measurements from an earlier build. They do not measure this release.

## Browser tests

Set `CHROME_PATH` and `CHROME_BIN` to the absolute path of a compatible Chrome or Chromium executable. After building, run each test in sequence. The first two tests use local port 8175 and expect 8176 to be unused.

```sh
cd tests/browser
node interact.mjs
node worldscope.mjs
cd ../..
node --test tests/selection.test.mjs
npm run test:pilot
node tests/interactions.mjs
python3 tests/inspect_outputs.py
```

The last command requires PyMuPDF. PaperPilot tests create local fixtures and results. The browser tests ran in Chromium. They are separate from the production build.

- Checked the shared header and WorldScope at widths of 320, 360, 390, 600, 768, 940, 941, 1041, 1141 and 1440 CSS pixels. Tested keyboard switching, persistence over navigation and reload, the narrow menu, archive filters, article progress and copy controls. All canonical pages had a visible H1 without scripts. PaperPilot has its own toolbar.
- WorldScope checks covered country selection from the map, globe rotation, zoom and reset, capital and country search, ranking downloads, comparison, timeline playback, bookmarks and share links. Tests block remote requests to verify the dated earthquake fallback, magnitude filtering, event details and independent weather failure handling.
- A separate live check retrieved weather and air quality for New Delhi, city search results for Mumbai and the USGS earthquake feed. Real services can change availability and quotas. Annual series in the included snapshot span 2000–2025 with some missing values.
- API Studio tested GET against the real local catalogue, POST to an isolated echo server, malformed JSON, custom headers, collections, history, cancellation, 404 and connection failure. No private target was contacted.
- PaperPilot passed three selection tests, 58 offline checks and its mobile interaction suite. Independent output inspection checked document content, ordering, forms, OCR, imports and exports.

## Before publishing

Serve only the new production directory. Check the deployed site on a phone and with a screen reader. Measure performance on the actual hosting provider. Deployment, DNS ownership, search submissions and indexing remain separate. See LAUNCH.md.
