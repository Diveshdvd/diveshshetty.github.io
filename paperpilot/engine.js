import { PDFDocument, degrees } from "pdf-lib";
import {
  pdf,
  isPDF,
  drawPage,
  picture,
  photoCanvas,
  canvas,
  bytes,
  encode,
  imageInfo,
  job,
  lines,
  local,
  validate,
  pauseUI,
} from "./io";
import { range } from "./model";
import { art } from "./tools";
import { paint } from "./paint";
const types = {
  pdf: "application/pdf",
  txt: "text/plain",
  html: "text/html",
  json: "application/json",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  csv: "text/csv",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export async function processFiles(task, items, o, signal, report) {
  const files = items.map((x) => x.file),
    file = files[0],
    outputs = [];
  const base =
    file.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{N} _-]/gu, "_")
      .slice(0, 85) || "document";
  function add(data, ext = "pdf", suffix = task) {
    outputs.push(
      new File([data], base + "-" + suffix + "." + ext, { type: types[ext] }),
    );
  }
  function step(i, n, label = "Processing") {
    signal.throwIfAborted();
    report(i, n, label);
  }
  step(0, 1, "Preparing");
  if (
    ["protect", "unlock", "repair"].includes(task) ||
    (task === "compress" && o.mode === "Keep text")
  ) {
    if (task !== "repair") {
      if (!o.password && task !== "compress") throw Error("Enter a password.");
      const d = await pdf(file, task === "unlock" ? o.password : undefined);
      const encrypted = (await d.getMetadata()).info.EncryptFilterName;
      await d.destroy();
      if (task === "unlock" && !encrypted)
        throw Error("This PDF is already open without encryption.");
      if (task !== "unlock" && encrypted)
        throw Error("Remove the existing password first.");
    }
    if (
      task === "protect" &&
      (o.password.length < 8 ||
        new TextEncoder().encode(o.password).length > 120)
    )
      throw Error("Choose a password of 8 to 120 bytes.");
    const owner = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
    try {
      add(
        await job(
          "q-worker",
          { task, file, password: o.password, owner },
          signal,
        ),
      );
    } catch (error) {
      if (task !== "repair" || signal.aborted) throw error;
      // A truncated cross-reference pointer can still leave readable indirect objects.
      const [rebuilt] = await job(
        "pages",
        { task: "recover", files, o: {} },
        signal,
      );
      add(rebuilt);
    }
  } else if (
    [
      "merge",
      "split",
      "extract",
      "delete",
      "reorder",
      "rotate",
      "crop",
      "duplicate",
      "blank",
      "resize",
      "background",
      "forms",
      "flatten",
      "metadata",
    ].includes(task)
  ) {
    const result = await job("pages", { task, files, o }, signal, step);
    result.forEach((r, i) =>
      add(r, "pdf", task + (result.length > 1 ? "-" + (i + 1) : "")),
    );
  } else if (["create", "docin", "sheetin", "webin"].includes(task)) {
    const office = await import("./office");
    add(await office.typePDF(await office.officeText(file), step));
  } else if (task === "excel") {
    await (
      await import("./office")
    ).spreadsheet(
      items[0].tables.filter((_, i) => o.tables.includes(i)),
      o.format,
      add,
    );
  } else if (task === "imageinfo")
    add(JSON.stringify(await imageInfo(file), null, 2), "json");
  else if (["convert", "quality", "turn", "scale", "trim"].includes(task)) {
    const img = await picture(file);
    const l = +o.left / 100 || 0,
      r = +o.right / 100 || 0,
      t = +o.top / 100 || 0,
      b = +o.bottom / 100 || 0;
    const sw = img.width * (1 - l - r),
      sh = img.height * (1 - t - b),
      angle = +o.angle || 0;
    const w = Math.round(+o.width || sw),
      h = Math.round(+o.height || (sh * w) / sw);
    const c = canvas(
      angle % 180 ? h : w,
      angle % 180 ? w : h,
      o.format === "JPG",
    );
    const ctx = c.getContext("2d");
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      img.width * l,
      img.height * t,
      sw,
      sh,
      -w / 2,
      -h / 2,
      w,
      h,
    );
    img.close();
    const ext = o.format.toLowerCase(),
      data = await encode(c, ext, +o.quality / 100);
    if (data.type !== types[ext])
      throw Error("The browser does not support this output format.");
    add(data, ext);
  } else if (["photos", "sheet", "id"].includes(task))
    add(await sheets(task, files, o, step));
  else if (task === "ocr") await recognize(file, o, step, add, signal);
  else if (task === "compare") await compare(files, step, add);
  else {
    const doc = await pdf(file);
    try {
      const selected = range(o.range || "", doc.numPages);
      if (
        ["render", "slides", "redact", "embedded"].includes(task) ||
        task === "compress"
      ) {
        if (selected.length > 150)
          throw Error(
            "Process 150 rendered pages at a time. Split the file into smaller parts first.",
          );
      }
      if (task === "render") {
        const ext = o.format.toLowerCase();
        for (const [j, i] of selected.entries()) {
          step(j + 1, selected.length, "Page");
          const c = await drawPage(doc, i, 0, +o.dpi);
          add(await encode(c, ext, +o.quality / 100), ext, "page-" + i);
          c.width = 1;
        }
      } else if (["word", "text", "html", "slides"].includes(task)) {
        const office = await import("./office");
        if (task === "slides")
          add(await office.slides(doc, selected, o.mode, step), "pptx");
        else
          add(
            await office.textOutput(doc, selected, task, step),
            { word: "docx", text: "txt", html: "html" }[task],
          );
      } else if (task === "embedded") await extractImages(doc, step, add);
      else if (
        art.includes(task) ||
        ["compress", "mark", "number"].includes(task)
      )
        add(await decorate(task, doc, file, items[0].marks, selected, o, step));
      else throw Error("Unknown tool.");
    } finally {
      await doc.destroy();
    }
  }
  if (!outputs.length) throw Error("No supported content found.");
  for (const [i, f] of outputs.entries()) {
    step(i + 1, outputs.length, "Checking output");
    await validate(f, task === "protect" ? o.password : undefined);
  }
  signal.throwIfAborted();
  return outputs;
}
async function sheets(task, files, o, step) {
  const out = await PDFDocument.create(),
    mm = 72 / 25.4;
  const [W, H] =
    o.paper === "Letter"
      ? [612, 792]
      : o.paper === "Custom"
        ? [+o.width, +o.height]
        : [595.28, 841.89];
  const margin = +o.margin * mm,
    gap = 3 * mm,
    id = task === "id";
  const cols = id
      ? Math.floor((W - 2 * margin + gap) / (+o.iw * mm + gap))
      : +o.cols || 1,
    rows = id
      ? Math.floor((H - 2 * margin + gap) / (+o.ih * mm + gap))
      : +o.rows || 1;
  const w = id ? +o.iw * mm : (W - 2 * margin - (cols - 1) * gap) / cols,
    h = id ? +o.ih * mm : (H - 2 * margin - (rows - 1) * gap) / rows;
  if (w <= 0 || h <= 0 || !cols || !rows)
    throw Error("These photos do not fit. Reduce the margins or grid size.");
  let p;
  for (const [i, f] of files.entries()) {
    step(i + 1, files.length, "Photo");
    const c = await photoCanvas(f, 3200);
    if (id) {
      const ctx = c.getContext("2d"),
        s = Math.min(c.width / w, c.height / h),
        sw = Math.round(w * s),
        sh = Math.round(h * s);
      const crop = ctx.getImageData(
        (c.width - sw) / 2,
        (c.height - sh) / 2,
        sw,
        sh,
      );
      c.width = sw;
      c.height = sh;
      ctx.putImageData(crop, 0, 0);
    }
    const image = await out.embedJpg(await bytes(await encode(c, "jpg", 0.96)));
    if (i % (cols * rows) === 0) p = out.addPage([W, H]);
    for (let j = id ? 0 : i; j < (id ? cols * rows : i + 1); j++) {
      const dim = image.scaleToFit(w, h),
        x = margin + (j % cols) * (w + gap),
        y = H - margin - (Math.floor(j / cols) % rows) * (h + gap) - h;
      p.drawImage(image, {
        x: x + (w - dim.width) / 2,
        y: y + (h - dim.height) / 2,
        ...dim,
      });
    }
    c.width = 1;
  }
  return out.save();
}
async function decorate(task, doc, file, marks, selected, o, step) {
  const raster = task === "redact" || task === "compress";
  if (art.includes(task) && !marks.length)
    throw Error("Place at least one mark on the page first.");
  if (task === "redact" && marks.some((m) => m.kind !== "Redact"))
    throw Error("Use redaction rectangles only.");
  const out = raster
    ? await PDFDocument.create()
    : await PDFDocument.load(await file.arrayBuffer());
  let watermark;
  if (task === "mark" && o.image?.size) watermark = await picture(o.image);
  for (const [j, i] of selected.entries()) {
    step(j + 1, selected.length, "Page");
    const list = marks.filter((m) => m.page === i);
    if (!raster && art.includes(task) && !list.length) continue;
    const p = await doc.getPage(i),
      view = p.getViewport({ scale: 1 }),
      W = view.width,
      H = view.height;
    const scale = Math.min(2, Math.sqrt(10000000 / (W * H)));
    const c = raster
      ? await drawPage(doc, i, 0, +o.dpi || 180)
      : canvas(W * scale, H * scale, false);
    const ctx = c.getContext("2d");
    if (task === "number" || task === "mark") {
      ctx.scale(c.width / W, c.height / H);
      ctx.fillStyle = o.color;
      ctx.textAlign = "center";
      if (task === "number") {
        ctx.font = "13px sans-serif";
        ctx.fillText(o.header, W / 2, 26, W * 0.9);
        ctx.fillText(
          [o.footer, o.numbers ? String(i - 1 + Number(o.start)) : ""]
            .filter(Boolean)
            .join("   ·   "),
          W / 2,
          H - 22,
          W * 0.9,
        );
      } else {
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-0.55);
        ctx.globalAlpha = +o.opacity / 100;
        if (watermark) {
          const k = Math.min(
            (0.6 * W) / watermark.width,
            (0.5 * H) / watermark.height,
          );
          ctx.drawImage(
            watermark,
            (-watermark.width * k) / 2,
            (-watermark.height * k) / 2,
            watermark.width * k,
            watermark.height * k,
          );
        } else {
          if (!o.label.trim())
            throw Error("Enter watermark text or choose an image.");
          ctx.font = "bold " + W * 0.12 + "px sans-serif";
          ctx.fillText(o.label, 0, 0, W * 0.88);
        }
      }
    } else for (const mark of list) paint(c, mark);
    const jpg = task === "compress";
    const data = await bytes(
      await encode(c, jpg ? "jpg" : "png", +o.quality / 100 || 0.9),
    );
    const im = jpg ? await out.embedJpg(data) : await out.embedPng(data);
    if (raster) out.addPage([W, H]).drawImage(im, { width: W, height: H });
    else {
      const [x, y] = view.convertToPdfPoint(0, H);
      out
        .getPage(i - 1)
        .drawImage(im, {
          x,
          y,
          width: W / p.userUnit,
          height: H / p.userUnit,
          rotate: degrees(view.rotation),
        });
    }
    c.width = c.height = 1;
  }
  watermark?.close();
  return out.save();
}
async function recognize(file, o, step, add, signal) {
  const { createWorker } = (await import("tesseract.js")).default;
  const doc = isPDF(file) ? await pdf(file) : null,
    n = doc?.numPages || 1;
  let page = 1,
    worker,
    errors;
  const failure = new Promise((_, reject) => {
    errors = reject;
  });
  const cancel = () => {
    errors(Error("Cancelled"));
    worker?.terminate();
  };
  signal.addEventListener("abort", cancel);
  try {
    if (n > 100) throw Error("Split scans into groups of up to 100 pages.");
    step(0, n, "Loading OCR");
    worker = await Promise.race([
      createWorker(o.lang, 1, {
        workerPath: local("worker.min.js"),
        workerBlobURL: false,
        corePath: local(""),
        langPath: local(""),
        cacheMethod: "none",
        errorHandler: () =>
          errors(Error("OCR could not read the image or language assets.")),
        logger: (m) => {
          if (m.status === "recognizing text" && !signal.aborted)
            step(page - 1 + m.progress, n, "OCR page " + page + " of " + n);
        },
      }),
      failure,
    ]);
    const text = [],
      out = await PDFDocument.create();
    for (; page <= n; page++) {
      step(page - 1, n, "OCR page " + page + " of " + n);
      const c = doc
        ? await drawPage(doc, page, 0, 210)
        : await photoCanvas(file, 3200);
      const { data } = await Promise.race([
        worker.recognize(c, {}, { text: true, pdf: true }),
        failure,
      ]);
      text.push(data.text);
      const part = await PDFDocument.load(data.pdf);
      const [copy] = await out.copyPages(part, [0]);
      const view = doc
        ? (await doc.getPage(page)).getViewport({ scale: 1 })
        : { width: c.width * 0.48, height: c.height * 0.48 };
      copy.scaleContent(
        view.width / copy.getWidth(),
        view.height / copy.getHeight(),
      );
      copy.setSize(view.width, view.height);
      out.addPage(copy);
      c.width = 1;
    }
    if (!text.join("").trim())
      throw Error(
        "No text recognised. Check orientation, contrast and language.",
      );
    add(text.join("\n\n"), "txt");
    add(await out.save(), "pdf", "searchable");
  } finally {
    signal.removeEventListener("abort", cancel);
    await worker?.terminate();
    await doc?.destroy();
  }
}
async function extractImages(doc, step, add) {
  const { OPS } = await import("pdfjs-dist");
  let number = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    step(i, doc.numPages, "Searching page");
    const page = await doc.getPage(i),
      ops = await page.getOperatorList();
    for (const [j, op] of ops.fnArray.entries()) {
      if (![OPS.paintImageXObject, OPS.paintInlineImageXObject].includes(op))
        continue;
      const id = ops.argsArray[j][0],
        img =
          typeof id === "string"
            ? await new Promise((r) =>
                (id.startsWith("g_") ? page.commonObjs : page.objs).get(id, r),
              )
            : id;
      if (!img) continue;
      const { width: w, height: h } = img,
        c = canvas(w, h, false),
        ctx = c.getContext("2d");
      if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
      else if ([2, 3].includes(img.kind)) {
        const px = ctx.createImageData(w, h),
          stride = img.kind === 2 ? 3 : 4;
        for (let k = 0; k < w * h; k++) {
          for (let m = 0; m < 3; m++)
            px.data[k * 4 + m] = img.data[k * stride + m];
          px.data[k * 4 + 3] = stride === 4 ? img.data[k * 4 + 3] : 255;
        }
        ctx.putImageData(px, 0, 0);
      } else continue;
      add(await encode(c), "png", "image-" + ++number);
      c.width = 1;
    }
    page.cleanup();
  }
}
async function compare(files, step, add) {
  const a = await pdf(files[0]);
  let b;
  try {
    b = await pdf(files[1]);
    const n = Math.max(a.numPages, b.numPages),
      report = [
        "Original pages " + a.numPages + " · Revised pages " + b.numPages,
      ];
    for (let i = 1; i <= n; i++) {
      step(i, n, "Comparing page");
      const sets = [];
      for (const d of [a, b])
        sets.push(i > d.numPages ? [] : (await lines(d, i)).map((l) => l.text));
      const subtract = (arr, other) => {
        other = [...other];
        return arr.filter((x) => {
          const k = other.indexOf(x);
          if (k === -1) return true;
          other.splice(k, 1);
          return false;
        });
      };
      const removed = subtract(sets[0], sets[1]),
        added = subtract(sets[1], sets[0]);
      const pair = [];
      for (const d of [a, b])
        pair.push(i <= d.numPages ? await drawPage(d, i, 640) : null);
      const W = 640,
        H = Math.max(...pair.map((c) => c?.height || 0));
      const result = canvas(W * 3, H + 36),
        ctx = result.getContext("2d");
      ctx.fillStyle = "#333";
      ctx.font = "bold 18px sans-serif";
      for (const [j, label] of [
        "Original",
        "Revised",
        "Differences",
      ].entries()) {
        ctx.fillText(label, 10 + j * W, 24);
        if (pair[j]) ctx.drawImage(pair[j], j * W, 36);
      }
      const p = ctx.getImageData(0, 36, W, H),
        q = ctx.getImageData(W, 36, W, H);
      let changed = false;
      for (let k = 0; k < p.data.length; k += 4) {
        const diff = [0, 1, 2].some(
          (m) => Math.abs(p.data[k + m] - q.data[k + m]) > 20,
        );
        if (diff) changed = true;
        p.data[k] = diff ? 242 : 195 + q.data[k] / 4.3;
        p.data[k + 1] = diff ? 65 : p.data[k];
        p.data[k + 2] = diff ? 26 : p.data[k];
      }
      ctx.putImageData(p, W * 2, 36);
      const status = !pair[0]
        ? "Added"
        : !pair[1]
          ? "Removed"
          : changed || added.length || removed.length
            ? "Changed"
            : "No change detected";
      report.push(
        "Page " + i + " · " + status,
        ...removed.map((x) => "− " + x),
        ...added.map((x) => "+ " + x),
      );
      if (status !== "No change detected")
        add(await encode(result), "png", "comparison-" + i);
      result.width = 1;
      await pauseUI();
    }
    add(report.join("\n"), "txt", "comparison");
  } finally {
    await a.destroy();
    await b?.destroy();
  }
}
