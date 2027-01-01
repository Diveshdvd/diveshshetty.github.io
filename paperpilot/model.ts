export function range(value: string, count: number, repeat = false): number[] {
  const output: number[] = [];
  if (!value.trim()) return Array.from({ length: count }, (_, i) => i + 1);
  for (const part of value.split(",")) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw Error("Enter pages like 1, 3-5.");
    const a = Number(match[1]),
      b = Number(match[2] || a);
    if (!a || b < a || b > count)
      throw Error("Choose pages from 1 to " + count + " in ascending ranges.");
    if (output.length + b - a >= 3000)
      throw Error("Limit the selection to 3,000 pages.");
    for (let i = a; i <= b; i++) output.push(i);
  }
  return repeat ? output : Array.from(new Set(output));
}
export function groups(mode: string, value: string, count: number) {
  if (mode === "Individual pages") return range("", count).map((n) => [n]);
  if (!value.trim()) throw Error("Enter at least one page number.");
  if (mode === "Split after pages") {
    const breaks = range(value, count).sort((a, b) => a - b);
    if (breaks.at(-1) !== count) breaks.push(count);
    return breaks.map((p, i) =>
      range((breaks[i - 1] || 0) + 1 + "-" + p, count),
    );
  }
  return value.split(",").map((v) => {
    if (!v.trim()) throw Error("Remove empty ranges.");
    return range(v, count);
  });
}
export type Line = {
  text: string;
  cells: string[];
  size: number;
  bold: boolean;
  y: number;
  x: number;
};
export function readLines(items: any[]): Line[] {
  const rows: any[][] = [];
  for (const t of items
    .filter((t) => t.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const row = rows.at(-1);
    if (!row || Math.abs(row[0].transform[5] - t.transform[5]) > 3)
      rows.push([t]);
    else row.push(t);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.transform[4] - b.transform[4]);
    const cells: string[] = [];
    let edge = -Infinity;
    for (const t of row) {
      const gap = t.transform[4] - edge;
      if (gap > Math.max(9, t.height * 0.85)) cells.push(t.str.trim());
      else cells[cells.length - 1] += (gap > 1.5 ? " " : "") + t.str.trim();
      edge = t.transform[4] + t.width;
    }
    const first = row[0];
    return {
      cells,
      text: cells.join("    "),
      size: first.height || 12,
      bold: /bold/i.test(first.fontName),
      y: first.transform[5],
      x: first.transform[4],
    };
  });
}
export function tables(lines: Line[]) {
  const results: string[][][] = [];
  let block: string[][] = [],
    prev: Line | undefined;
  function flush() {
    if (block.length >= 2) results.push(block);
    block = [];
  }
  for (const line of lines) {
    if (
      line.cells.length < 2 ||
      (prev && Math.abs(prev.y - line.y) > Math.max(36, line.size * 3))
    )
      flush();
    if (line.cells.length >= 2) block.push(line.cells);
    prev = line;
  }
  flush();
  return results;
}
