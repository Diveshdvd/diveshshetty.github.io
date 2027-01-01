import { lines, drawPage, local, pauseUI } from "./io";
import { html } from "./tools";
import { PDFDocument } from "pdf-lib";
export async function officeText(file) {
  if (/\.txt$/i.test(file.name)) return file.text();
  if (/\.html?$/i.test(file.name)) {
    // parse5 never instantiates a browser document or requests referenced assets.
    const { parse } = await import("parse5");
    function plain(node) {
      if (
        ["script", "style", "head", "template", "svg", "iframe"].includes(
          node.tagName,
        )
      )
        return "";
      const text = node.value ?? (node.childNodes || []).map(plain).join("");
      return (
        text +
        (/^(p|div|h[1-6]|li|br|tr|section|article)$/.test(node.tagName)
          ? "\n"
          : node.tagName === "td"
            ? "  "
            : "")
      );
    }
    return plain(parse(await file.text())).trim();
  }
  const { default: JSZip } = await import("jszip"),
    zip = await JSZip.loadAsync(file);
  if (
    Object.values(zip.files).reduce(
      (s, e) => s + (e._data?.uncompressedSize || 0),
      0,
    ) > 45000000
  )
    throw Error("Office file expands beyond 45 MB.");
  const xml = async (name) => {
    const raw = await zip.file(name)?.async("string");
    if (!raw || /<!DOCTYPE/i.test(raw))
      throw Error("Missing or unsupported Office XML.");
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid Office XML.");
    return doc;
  };
  const tags = (d, t) => Array.from(d.getElementsByTagNameNS("*", t));
  if (/docx$/i.test(file.name))
    return tags(await xml("word/document.xml"), "p")
      .map((p) =>
        tags(p, "t")
          .map((x) => x.textContent)
          .join(""),
      )
      .join("\n");
  const shared = zip.file("xl/sharedStrings.xml")
    ? tags(await xml("xl/sharedStrings.xml"), "si").map((x) => x.textContent)
    : [];
  const out = [];
  for (const name of Object.keys(zip.files)
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort()) {
    out.push("Sheet " + name.match(/\d+/)[0]);
    for (const row of tags(await xml(name), "row")) {
      const cells = [];
      for (const c of tags(row, "c")) {
        const type = c.getAttribute("t"),
          val = tags(c, "v")[0]?.textContent || "";
        const col = (c.getAttribute("r") || "").replace(/\d/g, "");
        cells.push(
          col +
            " " +
            (type === "s"
              ? shared[+val]
              : type === "inlineStr"
                ? c.textContent
                : val),
        );
      }
      out.push(cells.join("    |    "));
    }
    out.push("");
  }
  return out.join("\n");
}
export async function typePDF(text, step) {
  if (!text.trim()) throw Error("No readable text found.");
  if (text.length > 350000)
    throw Error("Limit text input to 350,000 characters.");
  const doc = await PDFDocument.create();
  doc.registerFontkit((await import("@pdf-lib/fontkit")).default);
  const fonts = await Promise.all(
    ["NotoSans", "NotoSansDevanagari"].map(async (n) =>
      doc.embedFont(
        await (await fetch(local("fonts/" + n + "-Regular.ttf"))).arrayBuffer(),
        { subset: true },
      ),
    ),
  );
  const sets = fonts.map((f) => new Set(f.getCharacterSet()));
  let page,
    y = 0,
    x = 48,
    unknown = 0;
  function next() {
    y -= 17;
    x = 48;
    if (y < 48) {
      page = doc.addPage([595, 842]);
      y = 788;
    }
  }
  const paragraphs = text.replace(/\r/g, "").replace(/\t/g, "    ").split("\n");
  for (const [i, line] of paragraphs.entries()) {
    next();
    for (let part of line.match(
      /[\u0900-\u097f]+|[^\s\u0900-\u097f]{1,45}|\s{1,30}/gu,
    ) || []) {
      const k = /[\u0900-\u097f]/.test(part) ? 1 : 0,
        font = fonts[k];
      part = Array.from(part)
        .map((c) => {
          if (sets[k].has(c.codePointAt(0))) return c;
          unknown++;
          return "?";
        })
        .join("");
      const width = font.widthOfTextAtSize(part, 11);
      if (x + width > 547) next();
      page.drawText(part, { x, y, size: 11, font });
      x += width;
    }
    if (i % 30 === 0) {
      step(i, paragraphs.length);
      await pauseUI();
    }
  }
  if (unknown)
    throw Error(
      "Some characters are outside the bundled fonts. Use Latin or Devanagari text.",
    );
  return doc.save();
}
export async function textOutput(doc, selection, task, step) {
  const pages = [];
  for (const [j, i] of selection.entries()) {
    step(j + 1, selection.length);
    pages.push(await lines(doc, i));
  }
  if (!pages.flat().length)
    throw Error("No selectable text found. Run Scan & OCR first.");
  if (task === "word") {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const sections = pages.map((page) => ({
      children: page.map(
        (l) =>
          new Paragraph({
            spacing: { after: 70 },
            children: [
              new TextRun({
                text: l.text,
                size: Math.round(Math.min(44, Math.max(8, l.size)) * 2),
                bold: l.bold || l.size >= 16,
              }),
            ],
          }),
      ),
    }));
    return Packer.toBlob(new Document({ sections }));
  }
  if (task === "html")
    return (
      '<!doctype html><html lang="en"><meta charset="utf-8"><title>Extracted text</title><body>' +
      pages
        .map(
          (p) =>
            "<section>" +
            p.map((l) => "<p>" + html(l.text) + "</p>").join("") +
            "</section>",
        )
        .join("<hr>") +
      "</body></html>"
    );
  return pages.map((p) => p.map((l) => l.text).join("\n")).join("\n\n");
}
export async function spreadsheet(selected, format, add) {
  if (!selected.length) throw Error("Select a table first.");
  if (format === "CSV") {
    for (const [i, t] of selected.entries())
      add(
        t.rows
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
                  v.replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
        "csv",
        "table-" + (i + 1),
      );
  } else {
    const { default: Excel } = await import("exceljs/dist/exceljs.min.js");
    const book = new Excel.Workbook();
    selected.forEach(({ rows, page }, i) => {
      const sheet = book.addWorksheet("Page " + page + " table " + (i + 1));
      sheet.addRows(
        rows.map((r) =>
          r.map((v) =>
            /^-?(0|[1-9]\d{0,11})(\.\d+)?$/.test(v) ? Number(v) : v,
          ),
        ),
      );
      sheet.columns.forEach((col) => (col.width = 22));
      sheet.getRow(1).font = { bold: true };
    });
    add(await book.xlsx.writeBuffer(), "xlsx");
  }
}
export async function slides(doc, selection, mode, step) {
  const { default: Pptx } = await import("pptxgenjs");
  const deck = new Pptx(),
    view = (await doc.getPage(selection[0])).getViewport({ scale: 1 });
  const W = 10,
    H = (W * view.height) / view.width;
  deck.defineLayout({ name: "PDF", width: W, height: H });
  deck.layout = "PDF";
  for (const [j, i] of selection.entries()) {
    step(j + 1, selection.length);
    const slide = deck.addSlide(),
      c = await drawPage(doc, i, 1450);
    const s = Math.min(W / c.width, H / c.height),
      w = c.width * s,
      h = c.height * s;
    const rows = mode === "Page images" ? [] : await lines(doc, i);
    if (!rows.length)
      slide.addImage({
        data: c.toDataURL("image/jpeg", 0.92),
        x: (W - w) / 2,
        y: (H - h) / 2,
        w,
        h,
      });
    else {
      slide.addImage({
        data: c.toDataURL("image/jpeg", 0.8),
        x: 0,
        y: 0,
        w: w * 0.46,
        h: h * 0.46,
      });
      slide.addText(rows.map((l) => l.text).join("\n"), {
        x: W * 0.48,
        y: 0.2,
        w: W * 0.5,
        h: H - 0.4,
        fontSize: 15,
        fit: "shrink",
        valign: "top",
        breakLine: true,
      });
    }
    c.width = 1;
  }
  return deck.write({ outputType: "blob" });
}
