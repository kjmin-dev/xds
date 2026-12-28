import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultTheme } from "@acme/tokens";
import { groupNameHeight, type MenuRowKind, menuRowOffsets } from "./menuRows.ts";

const { size, border, space, typography } = defaultTheme;
const { listRow } = size.touch;
const separator = border.width.thin + 2 * space[1];
const text = 2 * space[2] + typography.body.lineHeight;

test("rows of one line are a list row apart, and the last offset is their whole height", () => {
  assert.deepEqual(menuRowOffsets(["line", "line"], defaultTheme, 1), {
    offsets: [0, listRow, 2 * listRow],
    exact: true,
  });
  assert.deepEqual(menuRowOffsets([], defaultTheme, 1), { offsets: [0], exact: true });
});

test("a separator takes its line and its margins, and moves the rows after it by that", () => {
  assert.ok(separator < listRow);
  assert.deepEqual(menuRowOffsets(["line", "separator", "line"], defaultTheme, 1), {
    offsets: [0, listRow, listRow + separator, 2 * listRow + separator],
    exact: true,
  });
});

test("a row without a kind has to be measured, and is estimated as a line until then", () => {
  const kinds: (MenuRowKind | undefined)[] = ["line", undefined, "separator"];
  assert.deepEqual(menuRowOffsets(kinds, defaultTheme, 1), {
    offsets: [0, listRow, 2 * listRow, 2 * listRow + separator],
    exact: false,
  });
});

test("larger text keeps a row's height while the row has room, and is measured beyond it", () => {
  const room = (listRow - 2 * space[2]) / typography.body.lineHeight;
  for (const scale of [0.8, 1, room])
    assert.deepEqual(menuRowOffsets(["line"], defaultTheme, scale), {
      offsets: [0, listRow],
      exact: true,
    });
  assert.deepEqual(menuRowOffsets(["line"], defaultTheme, 3), {
    offsets: [0, 2 * space[2] + typography.body.lineHeight * 3],
    exact: false,
  });
  // Text does not change a separator.
  assert.equal(menuRowOffsets(["separator"], defaultTheme, 3).exact, true);
});

test("a theme's own row, text and icon sizes count", () => {
  const theme = (touch: { listRow?: number; iconMd?: number }) => ({
    ...defaultTheme,
    size: { ...size, touch: { ...size.touch, ...touch } },
  });
  assert.deepEqual(menuRowOffsets(["line"], theme({ listRow: 20 }), 1), {
    offsets: [0, text],
    exact: true,
  });
  assert.equal(menuRowOffsets(["line"], theme({ listRow: 20, iconMd: 64 }), 1).exact, false);
});

test("a group's name and the gap over it count, at any text size", () => {
  for (const scale of [1, 1.3]) {
    const name = groupNameHeight(defaultTheme, scale);
    assert.deepEqual(menuRowOffsets(["name", "gap"], defaultTheme, scale), {
      offsets: [0, name, name + space[1]],
      exact: true,
    });
  }
  assert.ok(groupNameHeight(defaultTheme, 1.3) > groupNameHeight(defaultTheme, 1));
});
