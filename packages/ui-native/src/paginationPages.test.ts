import assert from "node:assert/strict";
import { test } from "node:test";
import { clampPage, paginationEntries } from "./paginationPages.ts";

test("a pagination shows every page when there are five or fewer", () => {
  assert.deepEqual(paginationEntries(1, 0), []);
  assert.deepEqual(paginationEntries(1, 1), [1]);
  assert.deepEqual(paginationEntries(3, 5), [1, 2, 3, 4, 5]);
});

test("a pagination shows the three pages at an end while the page shown is among them", () => {
  assert.deepEqual(paginationEntries(1, 12), [1, 2, 3, "gap", 12]);
  assert.deepEqual(paginationEntries(3, 12), [1, 2, 3, "gap", 12]);
  assert.deepEqual(paginationEntries(10, 12), [1, "gap", 10, 11, 12]);
  assert.deepEqual(paginationEntries(12, 12), [1, "gap", 10, 11, 12]);
});

test("a pagination shows the page between two gaps in the middle", () => {
  assert.deepEqual(paginationEntries(4, 12), [1, "gap", 4, "gap", 12]);
  assert.deepEqual(paginationEntries(9, 12), [1, "gap", 9, "gap", 12]);
});

test("a pagination never shows more than five, always the page shown, and no gap for one page", () => {
  for (let count = 1; count <= 30; count++) {
    for (let page = 1; page <= count; page++) {
      const entries = paginationEntries(page, count);
      assert.ok(entries.length <= 5, `${page} of ${count}: ${entries.join(" ")}`);
      assert.ok(entries.includes(page), `${page} of ${count}: ${entries.join(" ")}`);
      entries.forEach((entry, index) => {
        if (entry !== "gap") return;
        const before = entries[index - 1] as number;
        const after = entries[index + 1] as number;
        assert.ok(after - before > 2, `${page} of ${count}: ${entries.join(" ")}`);
      });
    }
  }
});

test("a page past either end is kept on the row", () => {
  assert.deepEqual(paginationEntries(40, 12), [1, "gap", 10, 11, 12]);
  assert.equal(clampPage(0, 12), 1);
  assert.equal(clampPage(40, 12), 12);
  assert.equal(clampPage(3, 0), 1);
});
