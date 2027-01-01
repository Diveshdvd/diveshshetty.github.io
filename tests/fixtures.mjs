import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = "tests/fixtures/";
mkdirSync(dir, { recursive: true });
const save = (name, data) => writeFileSync(dir + name, data);
const scan = sharp(
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720"><rect width="1200" height="720" fill="white"/><g font-family="sans-serif" font-size="65" fill="#111"><text x="80" y="160">PAPER PILOT</text><text x="80" y="270">LOCAL DOCUMENT TEST</text><text x="80" y="380">Invoice number 142</text><text x="80" y="490">Thank you for your order</text></g></svg>',
  ),
);
const jpg = await scan.jpeg({ quality: 99 }).toBuffer();
save("photo.jpg", jpg);
save("photo.png", await scan.png().toBuffer());
for (const [id, n] of Object.entries({
  one: 1,
  multi: 3,
  form: 1,
  table: 2,
  scan: 2,
  image: 1,
  large: 500,
})) {
  const doc = await PDFDocument.create();
  doc.setTitle("PaperPilot tests");
  doc.setAuthor("Sample Author");
  const image = ["image", "scan"].includes(id) ? await doc.embedJpg(jpg) : null;
  for (let i = 1; i <= n; i++) {
    const p = doc.addPage([600, 750]);
    if (id !== "scan")
      p.drawText(id + " Page " + i, { x: 55, y: 675, size: 22 });
    if (image) p.drawImage(image, { x: 0, y: 220, width: 600, height: 360 });
    if (id === "table") {
      for (const [j, row] of [
        ["Subject", "Score", "Hours"],
        ["English", "42", "18"],
        ["Science", "52", "16"],
      ].entries())
        row.forEach((v, k) =>
          p.drawText(v, { x: 60 + k * 150, y: 520 - j * 23, size: 13 }),
        );
    }
    if (id === "form") {
      const f = doc.getForm();
      f.createTextField("Name").addToPage(p, {
        x: 50,
        y: 500,
        width: 180,
        height: 30,
      });
      f.createCheckBox("Accept").addToPage(p, {
        x: 50,
        y: 450,
        width: 24,
        height: 24,
      });
    }
  }
  const buf = await doc.save();
  save(id + ".pdf", buf);
  if (id === "one")
    save("damaged.pdf", Buffer.from(buf).subarray(0, buf.length - 18));
}
save("bad.pdf", "Invalid input");
save("note.txt", "PaperPilot local text export");
save(
  "test.html",
  '<h1>Local text</h1><p>No external requests</p><img src="https://invalid.example/never.png"><script>throw Error("should never run")</script>',
);
