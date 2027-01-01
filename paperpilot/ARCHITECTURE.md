# Architecture and privacy

## Integration

The catalogue in src/lib/projects.ts drives the home Engineering section, Engineering index, projects.json, dynamic project case studies and sitemap. PaperPilot is appended, preserving the two existing project positions and their demo routes. The image components select its own screenshot. The shared layout keeps portfolio metadata, canonical links, verification variables and breadcrumbs. Only the PaperPilot demo substitutes the workspace for the portfolio header and footer and uses its own content policy, icon and app manifest.

## Execution model

| Module | Responsibility |
| --- | --- |
| build.mjs | Bundle ES modules with esbuild and copy the PDF.js worker, fonts, character maps, colour profiles, qpdf, Tesseract runtimes, trained data and licence notices to the demo path. |
| app.js, tools.js, settings.js | Render categories, search, queue, file previews, settings, recent tool names, output review and download manager. Tab state owns inputs and results. |
| model.ts | Parse one-based page selections, compute split groups, cluster PDF text fragments into lines and identify adjacent table rows by their spacing. |
| io.js | Load local bytes, open PDF.js documents, render bounded previews, start and terminate workers, inspect properties, validate generated files and package ZIPs. |
| pages.ts | Run page-tree manipulation, form and metadata work in a dedicated module worker using pdf-lib. |
| q-worker.js | Start a short-lived qpdf WebAssembly instance with a virtual filesystem. Generate a fresh random owner password for AES-256 protection. Discard worker state after each job. |
| engine.js | Route jobs, process images, assemble PDFs, apply overlays, compare pages, extract images, recognise scans and generate output files. |
| paint.js, editor.js | Record marks in normalised page coordinates. Replay them at preview and export resolutions. Export an ordinary edit as a transparent PNG layer over the source PDF. |
| office.js | Export DOCX, XLSX, CSV, PPTX, plain text and escaped HTML. Parse Office XML locally. Parse HTML with parse5 without executing scripts or fetching referenced resources. |
| offline.mjs, service-worker.js | Hash a build-specific asset list including Astro CSS and local fonts. On request, precache same-origin static files and respond only to allowlisted, query-free GETs. Scope is the demo directory. |

## File and memory lifecycle

The browser passes File objects to the active job. PDF.js and OCR use local workers. Page-tree work and qpdf run in short-lived workers. The queue runs jobs sequentially. Canvas rendering, some PDF assembly and Office packaging still use the main thread. Long encodes can delay cancellation. Pause takes effect between files. Cancel terminates dedicated jobs where possible and otherwise stops at the next processing boundary. Failed items stay in the queue for correction or retry.

The active PDF preview loads up to 12 thumbnails at a time. Full-resolution pages are rendered individually. Each canvas has dimension and area guards. Download objects and generated PDFs still consume memory until released. Large batches can exceed mobile limits. The app creates a temporary object URL on download and revokes it after dispatch. A full reload clears tab state. There is no automatic document history or server-side recovery.

A PDF result is reparsed and checked for accessible first and last pages. Protected files must reject an unauthenticated open and open with the supplied password. Images must decode. Office packages undergo ZIP integrity and main-part checks. ZIP archives must reopen. Text results must contain bytes. These are structural checks. Review layout and content separately.

## Privacy boundaries

There is no upload endpoint, analytics client, cloud OCR, account service or external processing call. The browser requests static code and assets from this site. A content security policy restricts network destinations, workers, media, object embeds and form submissions. The app passes local paths for Tesseract workers, cores and trained data, and disables the library's language cache. Optional offline storage holds published assets only. The app uses no document IndexedDB store, cookies or localStorage. Opening other portfolio tools, including API Studio, uses their original independent behaviour.

Redaction draws fully opaque, pixel-aligned fills before encoding each page losslessly. The output starts with an empty PDF and receives only those newly rendered images. Original text, layers, page dictionaries and attachments are not copied. An ordinary highlight, crop or rectangle provides no such protection. Redaction does not discover sensitive content automatically.

## Browser target and reference material

Target current desktop and mobile browsers with ES modules, module workers, Canvas 2D, Blob, File, createImageBitmap, WebAssembly and modern PDF.js support. Offline storage and install prompts require browser support and a secure context or localhost. Chromium was exercised as described in QA.md. Other engines require their own compatibility pass.

- [PDF.js browser and memory guidance](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions)
- [Tesseract.js local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md)
- [Tesseract.js performance guidance](https://github.com/naptha/tesseract.js/blob/master/docs/performance.md)
- [qpdf command line](https://qpdf.readthedocs.io/en/stable/cli.html)
- [pdf-lib form API](https://pdf-lib.js.org/docs/api/classes/pdfform)

Pinned versions are in the root lockfile. The build copies available package notices and retains bundled licence comments. Noto fonts include their distribution notice in fonts/LICENSE. Tesseract language packs come from the listed @tesseract.js-data packages. Review dependency versions and notices during updates, then rerun the offline browser suite.
