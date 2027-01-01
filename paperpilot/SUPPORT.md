# Feature support and limits

The application exposes 45 tools. The queue accepts multiple inputs unless a row below specifies one file, a pair or a combined output. Always keep an unchanged copy of the source. Rewriting a PDF can invalidate digital signatures, remove accessibility tags or change interactive features.

## Organise PDF

| Tool | Output | Scope |
| --- | --- | --- |
| Merge PDF | One PDF | At least two files. Drag or use arrows. Pages retain the chosen document order. |
| Split PDF | Multiple PDFs | One file per page, one per comma-separated range or split after numbered pages. Up to 300 outputs per input. |
| Extract pages | PDF | Choose pages by thumbnail or ordered range list. Duplicate entries are collapsed. |
| Delete pages | PDF | At least one page must remain. |
| Reorder pages | PDF | Drag visible thumbnails or type an order including each page exactly once. Use the input for moves across thumbnail sets or on touch devices. |
| Rotate PDF | PDF | Clockwise 90°, 180° or 270° on selected pages. Leave the selection empty for all pages. |
| Crop PDF | PDF | Percentage margins change the CropBox. Content outside the visible region is still present. |
| Duplicate pages | PDF | One extra copy beside each chosen original. |
| Add blank pages | PDF | Insert before page one, after a page or at the end. |
| Resize PDF | PDF | Uniform scaling to fit A4, Letter or custom dimensions in points. |
| Page background | PDF | Colour behind visible content. An opaque scan can hide the background. |

Some page-copy operations omit document-level bookmarks, attachments, form trees or links. Flatten filled forms first. Resize and background use embedded page content and can omit annotations.

## Edit PDF

| Tool | Output | Scope |
| --- | --- | --- |
| Edit PDF | PDF | Text, images, rectangle, ellipse, highlight, underline, strikethrough, drawing, note, arrow, stamp and signature. Supports selection, movement, delete, zoom, pan, undo and redo. One PDF. |
| Sign PDF | PDF | Freehand signature or image placement. One PDF. No identity authentication or digital certificate. |
| Watermark PDF | PDF | Text or uploaded image at a chosen opacity. An uploaded image takes priority. |
| Page numbers | PDF | Header and footer text, optional page numbering with an offset. |
| Fill PDF forms | PDF | One AcroForm. Text, checkbox, single selection, radio and drop-down fields where available. Read-only, password, XFA, calculations and signature fields are unsupported. Some fonts and scripts may fail. |
| Flatten PDF | PDF | Uses available field appearances. Verify every value. |

The editor adds visual marks to a new transparent layer and keeps the original page underneath. It cannot rewrite an existing paragraph, build a threaded comment, choose individual glyphs automatically or change an existing signature. The visible marks become fixed on export. Use Redact PDF to remove content.

## Convert PDF

| Tool | Output | Scope |
| --- | --- | --- |
| PDF to Word | DOCX | Editable lines and sections with approximate font sizes and emphasis. Columns, line order, graphics and tables can need manual work. |
| PDF to Excel | XLSX or CSV | One PDF. Review and select adjacent aligned text rows. XLSX has a sheet per selected table. CSV has a file per table. Complex, ruled, merged or scanned cells can be missed. Inspect inferred numbers and dates. |
| PDF to PowerPoint | PPTX | Each page becomes a picture slide, or editable text beside a reference image. Pages with no text use a picture. No reconstruction of individual graphics. |
| PDF to images | JPG or PNG | Selected pages with requested DPI subject to canvas limits. Quality affects JPEG only. |
| PDF to text | TXT | Positioned fragments grouped into reading lines. Use OCR for scans. |
| PDF to HTML | HTML | Escaped text grouped by page. Layout and images are omitted. |
| Images to PDF | One PDF | A photo per page, scaled to fit. The sheet tools provide grids. |
| Word to PDF | PDF | DOCX body paragraphs reflowed as text. Headers, media and rich styling are omitted. |
| Excel to PDF | PDF | XLSX cell references and stored values as wrapped text. Formulas are not evaluated. Date serials can appear as numbers. |
| HTML to PDF | PDF | Plain content from local HTML. Scripts, network resources and CSS layout are ignored. |

Office and HTML imports use a simple text layout with bundled Latin and Devanagari fonts. Complex scripts can require corrections. Legacy binary Office formats, encrypted Office documents and macro execution are unsupported.

## Compression, security and OCR

| Tool | Output | Scope |
| --- | --- | --- |
| Compress PDF | PDF | Keep text rewrites structure, recompresses streams and optimises eligible images using qpdf. Raster mode offers Low, Recommended and Strong settings plus DPI and JPEG quality controls. Review size changes and compare the first page. Larger results are reported. |
| Protect PDF | PDF | Standard AES-256 encryption with opening password, generated owner secret and an open/closed validation check. Choose a strong password. Some older readers cannot open it. |
| Remove password | PDF | Requires the supplied opening password to pass PDF.js and qpdf checks. No password discovery. Unsupported encryption and permission-only documents can fail. |
| PDF metadata | PDF | Shows title, author, subject, dates, creator, producer and version. Rebuilds pages excluding the document info and catalogue/page metadata. This does not remove every identifier, annotation, embedded object or image EXIF field. |
| Redact PDF | PDF | One file. Cover sensitive regions with rectangles. All pages are rebuilt from pixels. Searchable text, forms, original objects and links are lost. Check the visible pixels around every mark before sharing. |
| Compare PDFs | TXT and PNG | Exactly two files. Counts, changed lines, added or removed pages, and side-by-side raster differences. Position-based matching at 640 px width can miss tiny details or flag subsequent pages after an insertion. |
| Scan & OCR | TXT and searchable PDF | English, Hindi, Marathi, English + Hindi and English + Marathi. Accepts photos and multipage PDFs. Check language, orientation, contrast and spelling. Recognition is approximate and can miss handwriting. OCR creates a raster page with an OCR text layer. |

## Image tools and utilities

| Tool | Output | Scope |
| --- | --- | --- |
| Convert images | JPG, PNG, WebP | Browser-decoded images. Canvas re-encoding generally drops source metadata. JPEG uses a white background. |
| Compress images | JPG or WebP | Quality control, actual change in bytes and comparison preview. |
| Resize images | JPG, PNG, WebP | Width and optional height in pixels. Empty height preserves proportions. |
| Crop images | JPG, PNG, WebP | Percentage margins with a visual preview. |
| Rotate images | JPG, PNG, WebP | 90°, 180° or 270°. |
| Image information | JSON | Dimensions, MIME type, size and supported EXIF values. The report may include location data. |
| Photo sheets | One PDF | Ordered images, custom rows and columns, margins and paper size. |
| ID photo sheet | PDF | Repeats a centred portrait crop at chosen millimetre dimensions. Print at actual size. Check the required background and framing yourself. |
| Text to PDF | PDF | Plain text input or pasted text. Up to 350,000 characters. |
| Extract images | PNG | Decoded embedded bitmap, RGB and RGBA objects. Masks, vector art and some uncommon image types are skipped. |
| Recover PDF | PDF | Rewrites readable structures with qpdf and falls back to a fresh page tree from readable indirect objects. It cannot recreate missing data or guarantee a complete repair. |

## Capacity and review

A queue accepts up to 60 files, 75 MiB per file and 180 MiB in total. Regular PDF preview accepts up to 3,000 pages. OCR accepts 100 pages per input. Selected high-memory exports limit rendering to 150 pages. Some image decoding and canvas size limits are lower on mobile. Previews and exports can reduce requested resolution to fit the pixel budget. Files that expand heavily may exhaust memory even below these limits. Process smaller batches and review the downloaded files before deleting originals.

The download manager lists results for the current tab. Use the eye for PDFs, images, text, JSON, CSV and basic Office text previews. Inspect slides in a presentation viewer. Protected files require an external viewer or the Remove password tool. ZIP export includes successful outputs only.
