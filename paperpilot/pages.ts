import {
  PDFDocument,
  PDFName,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  PDFOptionList,
  degrees,
  rgb,
} from "pdf-lib";
import { range, groups } from "./model";
const load = async (file: File) =>
  PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
async function run({
  task,
  files,
  o,
}: {
  task: string;
  files: File[];
  o: Record<string, any>;
}) {
  const doc = await load(files[0]),
    pages = doc.getPages(),
    n = pages.length;
  const send = (data: unknown) => self.postMessage(data);
  const report = (done: number, total: number) =>
    send({ progress: [done, total] });
  if (task === "recover") {
    if (!n) throw Error("No recoverable pages.");
    const fresh = await PDFDocument.create();
    for (const p of await fresh.copyPages(doc, doc.getPageIndices()))
      fresh.addPage(p);
    send({ result: [await fresh.save()] });
    return;
  }
  if (task === "fields") {
    const fields = doc
      .getForm()
      .getFields()
      .flatMap((f): any[] => {
        const name = f.getName();
        if (f.isReadOnly()) return [];
        if (f instanceof PDFTextField && !f.isPassword())
          return [{ name, value: f.getText() || "" }];
        if (f instanceof PDFCheckBox) return [{ name, value: f.isChecked() }];
        if (
          f instanceof PDFDropdown ||
          f instanceof PDFRadioGroup ||
          f instanceof PDFOptionList
        )
          return [
            {
              name,
              value: [f.getSelected()].flat()[0] || "",
              options: f.getOptions(),
            },
          ];
        return [];
      });
    send({ fields });
    return;
  }
  if (task === "forms" || task === "flatten") {
    const form = doc.getForm();
    if (task === "forms")
      for (const [name, value] of o.fields) {
        const f = form.getField(name);
        if (f instanceof PDFCheckBox) value ? f.check() : f.uncheck();
        else if (f instanceof PDFTextField) f.setText(value);
        else if (
          f instanceof PDFDropdown ||
          f instanceof PDFRadioGroup ||
          f instanceof PDFOptionList
        ) {
          if (value) f.select(value);
          else f.clear();
        }
      }
    if (o.flatten || task === "flatten") {
      // pdf-lib can leave a deleted widget reference in the annotation array.
      form.flatten();
      for (const page of pages) {
        const annots = page.node.Annots();
        if (!annots) continue;
        for (let k = annots.size() - 1; k >= 0; k--) {
          if (!doc.context.lookup(annots.get(k))) annots.remove(k);
        }
      }
    }
  } else if (task === "metadata") {
    doc.context.trailerInfo.Info = undefined;
    doc.catalog.delete(PDFName.of("Metadata"));
    for (const p of pages) p.node.delete(PDFName.of("Metadata"));
    // Rebuild the page tree so unreachable dictionaries are not written.
    const fresh = await PDFDocument.create({ updateMetadata: false });
    for (const page of await fresh.copyPages(doc, doc.getPageIndices()))
      fresh.addPage(page);
    send({ result: [await fresh.save()] });
    return;
  } else if (
    task === "merge" ||
    task === "split" ||
    task === "extract" ||
    task === "reorder" ||
    task === "delete" ||
    task === "duplicate"
  ) {
    const chosen = range(o.range || "", n, task === "reorder");
    if (["delete", "duplicate", "extract"].includes(task) && !o.range.trim())
      throw Error("Select at least one page.");
    if (task === "merge") {
      const out = await PDFDocument.create();
      for (const [i, file] of files.entries()) {
        const source = i ? await load(file) : doc;
        for (const page of await out.copyPages(source, source.getPageIndices()))
          out.addPage(page);
        report(i + 1, files.length);
      }
      send({ result: [await out.save()] });
      return;
    }
    const all = range("", n);
    const selections =
      task === "split"
        ? groups(o.mode, o.range, n)
        : [
            task === "delete"
              ? all.filter((i) => !chosen.includes(i))
              : task === "duplicate"
                ? all.flatMap((i) => (chosen.includes(i) ? [i, i] : [i]))
                : chosen,
          ];
    if (
      task === "reorder" &&
      (chosen.length !== n || new Set(chosen).size !== n)
    )
      throw Error("Include each page once.");
    if (selections.length > 300)
      throw Error("Split into 300 or fewer files at a time.");
    const result = [];
    for (const selection of selections) {
      if (!selection.length) throw Error("Keep at least one page.");
      const out = await PDFDocument.create();
      for (const p of await out.copyPages(
        doc,
        selection.map((i) => i - 1),
      ))
        out.addPage(p);
      result.push(await out.save());
      report(result.length, selections.length);
    }
    send({ result });
    return;
  } else if (task === "blank") {
    const at = o.after === "" ? n : Number(o.after);
    if (at > n) throw Error("Choose an insertion point within this document.");
    const { width, height } = pages[Math.max(at - 1, 0)].getSize();
    for (let i = 0; i < +o.count; i++) doc.insertPage(at, [width, height]);
  } else if (task === "resize" || task === "background") {
    const out = await PDFDocument.create();
    const color = rgb(
      ...([1, 3, 5].map(
        (i) => parseInt((o.color || "#ffffff").slice(i, i + 2), 16) / 255,
      ) as [number, number, number]),
    );
    for (const [i, p] of pages.entries()) {
      const b = p.getCropBox(),
        [w, h] =
          task === "background"
            ? [b.width, b.height]
            : o.paper === "A4"
              ? [595.28, 841.89]
              : o.paper === "Letter"
                ? [612, 792]
                : [Number(o.width), Number(o.height)];
      const sheet = out.addPage([w, h]);
      sheet.setRotation(p.getRotation());
      sheet.drawRectangle({ width: w, height: h, color });
      const scale = Math.min(w / b.width, h / b.height);
      if (p.node.Contents()) {
        const src = await out.embedPage(p, {
          left: b.x,
          right: b.x + b.width,
          bottom: b.y,
          top: b.y + b.height,
        });
        sheet.drawPage(src, {
          x: (w - b.width * scale) / 2,
          y: (h - b.height * scale) / 2,
          xScale: scale,
          yScale: scale,
        });
      }
      report(i + 1, n);
    }
    send({ result: [await out.save()] });
    return;
  } else
    for (const i of range(o.range || "", n)) {
      const p = pages[i - 1];
      if (task === "rotate")
        p.setRotation(degrees((p.getRotation().angle + Number(o.angle)) % 360));
      else if (task === "crop") {
        const b = p.getCropBox();
        let sides = [+o.top, +o.right, +o.bottom, +o.left];
        for (let k = 0; k < p.getRotation().angle / 90; k++)
          sides.push(sides.shift()!);
        const [t, r, d, l] = sides.map((x) => x / 100);
        if (t + d >= 1 || l + r >= 1)
          throw Error("Leave some visible page area.");
        p.setCropBox(
          b.x + l * b.width,
          b.y + d * b.height,
          b.width * (1 - l - r),
          b.height * (1 - t - d),
        );
      } else throw Error("Unsupported page operation.");
    }
  send({ result: [await doc.save()] });
}
self.onmessage = ({ data }) =>
  run(data).catch((e) =>
    self.postMessage({ error: e.message || "Failed to write PDF." }),
  );
