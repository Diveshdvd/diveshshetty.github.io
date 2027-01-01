import test from "node:test";
import assert from "node:assert/strict";
import { range, groups, readLines, tables } from "../paperpilot/model.ts";
test("Ordered page selection retains the first occurrence", () => {
  assert.deepEqual(range("3,1-2,2", 3), [3, 1, 2]);
  assert.deepEqual(range("", 3), [1, 2, 3]);
  for (const input of ["0", "-1", "4", "3-2", "1-4", "1,,2", "page 1"])
    assert.throws(() => range(input, 3));
});
test("Splitting at boundaries yields no empty file", () => {
  assert.deepEqual(groups("Split after pages", "5,2,2", 5), [
    [1, 2],
    [3, 4, 5],
  ]);
  assert.deepEqual(groups("Page ranges", "1-2,3-4,5", 5), [
    [1, 2],
    [3, 4],
    [5],
  ]);
  assert.throws(() => groups("Page ranges", "2,", 5));
});
test("Table detection separates regions and ignores non-table lines", () => {
  const token = (str, x, y) => ({
    str,
    transform: [1, 0, 0, 1, x, y],
    height: 12,
    width: 28,
  });
  const items = [token("Heading", 10, 250)];
  for (const y of [200, 180, 100, 80])
    items.push(token("Item", 10, y), token("Value", 100, y));
  const result = tables(readLines(items));
  assert.equal(result.length, 2);
  assert.deepEqual(result[1], [
    ["Item", "Value"],
    ["Item", "Value"],
  ]);
});
