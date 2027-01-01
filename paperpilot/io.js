import { readLines, tables } from "./model";
const root = new URL("./", location.href).href;
export const local = (name) => root + name;
export const pauseUI = () => new Promise((r) => setTimeout(r, 0));
export const isPDF = (f) => /\.pdf$/i.test(f.name);
export const isImage = (f) => /\.(png|jpe?g|webp)$/i.test(f.name);
export async function pdf(file, password) {
  const api = await import("pdfjs-dist");
  api.GlobalWorkerOptions.workerSrc = local("pdf.worker.min.mjs");
  const task = api.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
    isEvalSupported: false,
    enableXfa: false,
    standardFontDataUrl: local("standard_fonts/"),
    cMapUrl: local("cmaps/"),
    cMapPacked: true,
    wasmUrl: local("wasm/"),
    iccUrl: local("iccs/"),
    maxImageSize: 48000000,
    verbosity: 0,
  });
  try {
    return await task.promise;
  } catch (e) {
    await task.destroy();
    if (e.name === "PasswordException")
      throw Error(
        password
          ? "Incorrect password or unsupported encryption."
          : "Password required. Use Remove password first.",
      );
    throw Error("Cannot read this PDF. Try Recover PDF on a copy.");
  }
}
export function canvas(w, h, white = true) {
  if (!(w > 0 && h > 0) || w * h > 24000000 || Math.max(w, h) > 16384)
    throw Error("Image is too large or empty. Try smaller dimensions.");
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  if (white) {
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}
export async function drawPage(
  doc,
  i,
  width = 180,
  dpi = 0,
  transparent = false,
) {
  const p = await doc.getPage(i),
    view = p.getViewport({ scale: 1 });
  const scale = Math.min(
    dpi ? dpi / 72 : width / view.width,
    Math.sqrt(13000000 / (view.width * view.height)),
    10000 / Math.max(view.width, view.height),
  );
  const viewport = p.getViewport({ scale });
  const c = canvas(viewport.width, viewport.height, !transparent);
  await p.render({
    canvas: c,
    canvasContext: c.getContext("2d"),
    viewport,
    background: transparent ? "rgba(0,0,0,0)" : "white",
  }).promise;
  p.cleanup();
  return c;
}
export async function picture(file) {
  if (!isImage(file)) throw Error("Choose a PNG, JPG or WebP file.");
  const bmp = await createImageBitmap(file).catch(() => {
    throw Error("Unsupported or damaged image.");
  });
  if (bmp.width * bmp.height > 48000000) {
    bmp.close();
    throw Error("Choose an image under 48 megapixels.");
  }
  return bmp;
}
export async function photoCanvas(file, max = 2400) {
  const img = await picture(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = canvas(img.width * s, img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c;
}
export const encode = (c, type = "png", quality = 0.9) =>
  new Promise((ok, fail) =>
    c.toBlob(
      (b) => (b ? ok(b) : fail(Error("Image encoding failed."))),
      "image/" + (type === "jpg" ? "jpeg" : type),
      quality,
    ),
  );
export const bytes = async (b) => new Uint8Array(await b.arrayBuffer());
export async function lines(doc, i) {
  const p = await doc.getPage(i),
    result = readLines((await p.getTextContent()).items);
  p.cleanup();
  return result;
}
export async function findTables(doc, step) {
  const all = [];
  for (let i = 1; i <= doc.numPages; i++) {
    step(i, doc.numPages);
    for (const rows of tables(await lines(doc, i))) all.push({ page: i, rows });
  }
  return all;
}
export function job(name, data, signal, progress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(local(name + ".js"), {
      type: name === "pages" ? "module" : "classic",
    });
    const stop = () => {
      worker.terminate();
      signal?.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      stop();
      reject(Error("Cancelled"));
    };
    if (signal?.aborted) return cancel();
    signal?.addEventListener("abort", cancel);
    worker.onmessage = ({ data }) => {
      if (data.progress) {
        progress?.(...data.progress);
        return;
      }
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data.result || data.fields);
    };
    worker.onerror = () => {
      stop();
      reject(Error("Processing worker stopped. Check memory and reload."));
    };
    worker.postMessage(data);
  });
}
export async function zip(files, update) {
  const { default: JSZip } = await import("jszip");
  const archive = new JSZip();
  for (const f of files) archive.file(f.name, f);
  const output = await archive.generateAsync({ type: "blob" }, (m) =>
    update?.(Math.round(m.percent)),
  );
  await JSZip.loadAsync(output);
  return output;
}
export async function validate(f, password) {
  if (!f.size) throw Error("Empty output. Check the input and settings.");
  const ext = f.name.split(".").pop();
  if (ext === "pdf") {
    if (password) {
      let exposed;
      try {
        exposed = await pdf(f);
      } catch (e) {
        if (!e.message.includes("Password required")) throw e;
      }
      if (exposed) {
        await exposed.destroy();
        throw Error("Output was not protected.");
      }
    }
    const doc = await pdf(f, password);
    try {
      if (!doc.numPages) throw Error("The PDF has no pages.");
      await doc.getPage(1);
      await doc.getPage(doc.numPages);
    } finally {
      await doc.destroy();
    }
  } else if (isImage(f)) {
    const im = await picture(f);
    im.close();
  } else if (["docx", "xlsx", "pptx"].includes(ext)) {
    const { default: JSZip } = await import("jszip");
    const z = await JSZip.loadAsync(f, { checkCRC32: true });
    if (
      !z.file(
        {
          docx: "word/document.xml",
          xlsx: "xl/workbook.xml",
          pptx: "ppt/presentation.xml",
        }[ext],
      )
    )
      throw Error("Office package failed validation.");
  }
}
export function thumb(c) {
  const data = c.toDataURL("image/jpeg", 0.84);
  c.width = c.height = 1;
  return data;
}
export async function imageInfo(f) {
  const bmp = await picture(f);
  const dims = {
    Width: bmp.width,
    Height: bmp.height,
    Format: f.type,
    Bytes: f.size,
  };
  bmp.close();
  const { default: exifr } = await import("exifr");
  const data = await exifr.parse(f).catch(() => null);
  return {
    ...dims,
    ...Object.fromEntries(
      Object.entries(data || {}).filter(
        ([, v]) => typeof v !== "object" || v instanceof Date,
      ),
    ),
  };
}
export async function metadata(doc) {
  const info = (await doc.getMetadata()).info;
  return Object.fromEntries(
    [
      "Title",
      "Author",
      "Subject",
      "CreationDate",
      "ModDate",
      "Creator",
      "Producer",
      "PDFFormatVersion",
    ].map((k) => [k, info[k] || "—"]),
  );
}
