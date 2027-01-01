# PaperPilot release checks

## Reproduction

Use Node 24.14 or newer, the root lockfile and an installed Chromium executable. Run from the portfolio root. The web app uses no Python or test server in production. PyMuPDF is an optional independent check of the files that Chromium actually downloaded.

```sh
npm ci
npm run verify
node --test tests/selection.test.mjs
export CHROME_BIN=/absolute/path/to/chromium
npm run test:pilot
node tests/interactions.mjs
python3 tests/inspect_outputs.py
```

Use separate test browser profiles. The test runner creates synthetic fixtures in tests/fixtures, writes outputs to tests/results and starts an ephemeral loopback server for the static build. Tests do not use a production account or post files to any endpoint. Do not use real documents in the fixture directory.

## Scope

| Check | Evidence |
| --- | --- |
| Build and portfolio | Astro check and production build, then all seven original node tests covering URLs, metadata, structured data, assets, canonical paths, accessibility hooks and site discovery. |
| Page operations | Drag files and pages, inspect page counts, compare extracted text order, check CropBox and rotation, insert a blank sheet, resize and colour a background. |
| Editor | Exercise the drawing tools, an uploaded picture, text, note, stamp, selection-independent undo/redo, signature appearance and page overlays. Inspect the exported page for both original text and the overlay. |
| Security | Reject the wrong password, reopen with the known synthetic password, remove encryption and verify the result. Check a marked pixel is black, the redaction output has one page image and no fonts or selectable text, and metadata fields are empty on the inspection sample. |
| Conversion | Reopen Office ZIP packages. Check text in the Word XML, two worksheets, CSV outputs, separate slide modes and basic reverse conversions. The HTML fixture includes an ignored script and remote image. |
| OCR | Read a two-page image-only PDF and a JPG/PNG batch. Reopen the searchable PDF independently. Repeat with bilingual language models using an English fixture. This exercises local model loading but does not quantify recognition accuracy on Hindi or Marathi documents. |
| Queue | Mix a bad file with a good file. Verify the valid result downloads. Check ZIP entry counts and CRCs. Test pause, cancellation, retry, downloads and a workspace reset. |
| Recovery | Recover a synthetic file with a truncated trailer. Reject a byte sequence with no PDF structure. |
| Mobile and layout | Check the tool directory at 320, 390, 768, 1024 and 1440 CSS pixels. Follow the real portfolio links, tap on the editor, preview a download and complete the queue controls in a 390 × 844 touch viewport. |
| Offline and privacy | Record browser requests. Prepare the static cache, set the browser context offline, close the loopback server, reload the application and run the tool suite. Separately inspect the online mobile flow for non-GET requests and third-party destinations. |
| Capacity | Merge a synthetic 500-page text PDF and a one-page PDF. Record browser-reported JavaScript heap around processing. This is a page-count stress check. Heap snapshots omit native buffers and worker peaks. |

## Interpretation

These results describe synthetic examples in headless Chromium on Linux. They are not an independent security audit, a guarantee of forensic redaction on arbitrary inputs, or certification of PDF/A, electronic signatures or regulated workflows. Real Safari, Firefox and physical mobile devices were not tested. Neither full Office visual fidelity nor OCR accuracy on handwriting, challenging languages or skewed photos has been established. The text-heavy 500-page sample is small in bytes. The 75 MiB per-file guard is not a guarantee that a device can process a file at that size.

## Results from this build

- Node 24.24.0 and headless Chromium 158.0.8127.0. The production build and all seven existing site tests passed. All three additional page-selection and table-detection tests passed.
- The 45-tool browser suite completed 58 positive cases plus two expected rejections. The successful mixed batch also verified that a bad input does not block a valid file. The runner reports the two expected rejections separately from the 58.
- The cold-start test loaded the application and cached its static assets, closed the server and reloaded offline. No external HTTP requests were observed. No additional origin requests reached the server after the offline transition. All tool operations and downloads, including local OCR and PDF encryption, completed without that server.
- The mobile touch test passed through clearing workspace data. The 501-page merge completed. The browser reported 26,000,000 bytes of JS heap both before and after the job, a coarse reading that cannot establish peak memory use.
- The source image PDF was 72,633 bytes in this run. Keeping text produced a slightly larger file. Strong raster compression reduced the test document to 19,938 bytes. This does not predict savings on other PDFs.
- Independent checks reopened outputs with PyMuPDF 1.26.6 and inspected PowerPoint XML. They verified page order, AES-256 password enforcement, absence of the test text and fonts in the redacted PDF, searchable OCR text on both pages at the original page size, and real editable slide text.
- See [the recorded test output](test-results.txt) for counts, file sizes, mobile widths and the independent checks.
