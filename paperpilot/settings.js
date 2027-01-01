import { html, visual } from "./tools";
const select = (id, label, list) =>
  "<label>" +
  label +
  '<select name="' +
  id +
  '">' +
  list
    .map(
      (x) =>
        '<option value="' +
        html(Array.isArray(x) ? x[0] : x) +
        '">' +
        html(Array.isArray(x) ? x[1] : x) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const input = (id, label, value = "", type = "text", attrs = "") =>
  "<label>" +
  label +
  '<input name="' +
  id +
  '" type="' +
  type +
  '" value="' +
  html(value) +
  '" ' +
  attrs +
  "></label>";
const num = (id, label, v, min, max, optional = false) =>
  input(
    id,
    label,
    v,
    "number",
    'min="' + min + '" max="' + max + '" ' + (optional ? "" : "required"),
  );
const note = (t) => '<p class="tip">' + t + "</p>";
const check = (id, title, yes = false) =>
  '<label class="check"><input name="' +
  id +
  '" type="checkbox" ' +
  (yes ? "checked" : "") +
  ">" +
  title +
  "</label>";
const paper =
  select("paper", "Paper size", ["A4", "Letter", "Custom"]) +
  '<div id="custom" hidden>' +
  num("width", "Width (pt)", 595, 50, 4000) +
  num("height", "Height (pt)", 842, 50, 4000) +
  "</div>";
const margins =
  '<div class="four">' +
  ["top", "right", "bottom", "left"]
    .map((side) =>
      num(side, side[0].toUpperCase() + side.slice(1) + " (%)", 5, 0, 90),
    )
    .join("") +
  "</div>";
const quality = num("quality", "Image quality (%)", 82, 1, 100);
const pixels = num("dpi", "Resolution (DPI)", 144, 36, 400);
const angle = select("angle", "Clockwise rotation", [
  [90, "90°"],
  [180, "180°"],
  [270, "270°"],
]);
const color = input("color", "Colour", "#27304b", "color");
const sig = note(
  "A signature is a visible mark only. It does not certify the file or verify identity.",
);
const basic = note(
  "Basic text and layout only. Review columns, images and complex formatting after conversion.",
);
const entries = {
  merge: note(
    "Add at least two PDFs. Drag files or use the arrows to set their order.",
  ),
  split:
    select("mode", "Split method", [
      "Individual pages",
      "Page ranges",
      "Split after pages",
    ]) +
    note(
      "For ranges, enter 1-3, 4-7 to create two PDFs. For split points, enter 2, 5 to cut after those pages.",
    ),
  reorder: note("Drag previews or type a complete sequence such as 3, 1, 2."),
  rotate: angle,
  crop:
    margins +
    note(
      "Cropping hides content. Use Redact PDF for confidential information.",
    ),
  blank:
    num("after", "Insert after page (0 for first)", "", 0, 3000, true) +
    num("count", "Blank pages", 1, 1, 100) +
    note("Leave the insertion point blank to append."),
  resize: paper,
  background:
    input("color", "Background colour", "#f6e5bf", "color") +
    note("Only transparent areas show the background."),
  edit:
    note(
      "Choose a tool above the page. Marks are applied to a transparent layer on export.",
    ) + sig,
  sign: sig,
  mark:
    input("label", "Watermark text", "DRAFT") +
    input(
      "image",
      "Or choose an image",
      "",
      "file",
      'accept=".png,.jpg,.jpeg,.webp"',
    ) +
    num("opacity", "Opacity (%)", 30, 1, 100) +
    color,
  number:
    input("header", "Header") +
    input("footer", "Footer") +
    check("numbers", "Page numbers", true) +
    num("start", "First page number", 1, 0, 99999) +
    color,
  forms: '<div id="fields"></div>' + check("flatten", "Flatten after filling"),
  flatten: note(
    "Field values become fixed page content. Save the original if you may need to edit them again.",
  ),
  word: basic,
  excel:
    select("format", "Save tables as", ["XLSX", "CSV"]) +
    note(
      "Check detected rows and columns before exporting. Adjacent lines with spaced columns are grouped.",
    ),
  slides:
    select("mode", "Slide content", [
      "Page images",
      "Editable text + page image",
    ]) +
    note(
      "Page images preserve the appearance. Editable slides pair extracted text with a smaller reference image. Scans fall back to page images.",
    ),
  render: select("format", "File format", ["JPG", "PNG"]) + pixels + quality,
  text: note("For scanned pages, use Scan & OCR."),
  html: basic,
  docin: basic,
  sheetin: note(
    "Exports cell references and cached values in sheet order. Charts, formulas and styling are omitted.",
  ),
  webin: note(
    "Only document text is printed. External resources, styles and scripts are ignored.",
  ),
  compress:
    select("mode", "Compression method", ["Keep text", "Rasterise pages"]) +
    note(
      "Keep text rewrites streams and optimises eligible images. Results can grow.",
    ) +
    '<div id="raster" hidden>' +
    select("preset", "Compression", ["Recommended", "Low", "Strong"]) +
    num("dpi", "Resolution (DPI)", 130, 36, 300) +
    num("quality", "JPEG quality (%)", 72, 1, 100) +
    note("Rasterising replaces text, forms and vectors with images.") +
    "</div>",
  protect:
    input(
      "password",
      "New password",
      "",
      "password",
      'required autocomplete="new-password" minlength="8"',
    ) +
    note(
      "Use at least eight characters. Keep a copy of the password. It cannot be recovered here.",
    ),
  unlock:
    input(
      "password",
      "Existing password",
      "",
      "password",
      'required autocomplete="off"',
    ) + note("Requires the correct opening password."),
  metadata: note(
    "Clears the document information dictionary and page and catalogue XMP. Attachments, annotations and visible content may still identify you.",
  ),
  redact: note(
    "Drag over sensitive content. Export rebuilds every page from pixels. All text selection, links and forms are lost. Review the result carefully.",
  ),
  compare: note(
    "Add exactly two PDFs, original first. Pages are matched by position. Orange pixels show visual differences.",
  ),
  ocr:
    select("lang", "Recognition language", [
      ["eng", "English"],
      ["hin", "Hindi"],
      ["mar", "Marathi"],
      ["eng+hin", "English + Hindi"],
      ["eng+mar", "English + Marathi"],
    ]) +
    note(
      "Get a text file and searchable PDF. Use upright, well-lit pages and check the spelling.",
    ),
  scale:
    num("width", "Width (px)", 1200, 1, 12000) +
    num("height", "Height (px)", "", 1, 12000, true) +
    note("Leave height empty to preserve proportions."),
  trim: margins,
  turn: angle,
  imageinfo: note(
    "The JSON report can include sensitive location and camera data.",
  ),
  photos: note("One photo per page. Drag to rearrange."),
  sheet: num("cols", "Columns", 2, 1, 10) + num("rows", "Rows", 3, 1, 10),
  id:
    num("iw", "Portrait width (mm)", 35, 10, 120) +
    num("ih", "Portrait height (mm)", 45, 10, 160) +
    note(
      "Centred crop. Print at 100% scale. Check your issuing authority’s requirements.",
    ),
  create:
    '<label>Type or paste text<textarea name="draft" rows="8" placeholder="Start writing…"></textarea></label>' +
    note("Use a text file or enter text here. Supports Latin and Devanagari."),
  embedded: note(
    "Exports decodable RGB, RGBA and bitmap objects. Vector artwork and some masks are skipped.",
  ),
  repair: note(
    "Rebuilds readable PDF structures. Missing page content and severely corrupt files cannot be restored.",
  ),
};
export function settings(id) {
  let content = entries[id] || "";
  if (visual.includes(id))
    content += input(
      "range",
      id === "split"
        ? "Ranges or split points"
        : id === "reorder"
          ? "Page order"
          : "Pages",
      "",
      "text",
      'placeholder="' +
        (["extract", "delete", "duplicate"].includes(id)
          ? "Choose pages"
          : "All pages") +
        '"',
    );
  if (["convert", "quality", "scale", "trim", "turn"].includes(id))
    content +=
      select(
        "format",
        "Output format",
        id === "quality" ? ["JPG", "WebP"] : ["PNG", "JPG", "WebP"],
      ) + quality;
  if (["sheet", "photos", "id"].includes(id))
    content += paper + num("margin", "Margin (mm)", 10, 0, 80);
  if (
    [
      "merge",
      "split",
      "delete",
      "extract",
      "reorder",
      "duplicate",
      "resize",
      "background",
      "metadata",
    ].includes(id)
  )
    content += note(
      "Page copies may lose form behaviour, links or bookmarks. Flatten completed forms first.",
    );
  return content;
}
