import assert from "node:assert/strict";
import { test } from "node:test";
import { createItemPropsCache, sameItemProps, sameRowProps } from "./rows.ts";

const item = (highlighted: boolean) => ({
  id: "select:item:a",
  role: "option",
  "data-highlighted": highlighted ? "" : undefined,
  "aria-selected": false,
  onClick: () => {},
  onPointerMove: () => {},
});

test("item props draw the same while their attributes do, whatever their handlers", () => {
  assert.equal(sameItemProps(item(false), item(false)), true);
  assert.equal(sameItemProps(item(false), item(true)), false);
});

test("item props differ when one has an attribute or a handler the other lacks", () => {
  const { onPointerMove: _, ...withoutHandler } = item(false);
  assert.equal(sameItemProps(item(false), withoutHandler), false);
  assert.equal(sameItemProps({ a: undefined }, { b: undefined }), false);
  assert.equal(sameItemProps({ a: 1 }, { a: () => {} }), false);
});

test("item props compare a style by identity, which draws anew when it is new", () => {
  assert.equal(sameItemProps({ style: { top: 0 } }, { style: { top: 0 } }), false);
});

test("row props compare objects by what they draw, and the rest by identity", () => {
  const option = { value: "a", label: "A" };
  const row = (highlighted: boolean, label = "A") => ({
    option: { ...option, label },
    labelId: "select-0-label",
    itemProps: item(highlighted),
    selected: false,
  });
  assert.equal(sameRowProps(row(false), row(false)), true);
  assert.equal(sameRowProps(row(false), row(true)), false);
  assert.equal(sameRowProps(row(false), row(false, "B")), false);
  assert.equal(sameRowProps({ selected: false }, { selected: true }), false);
  // A function the row is given directly is its own handler, which a new one replaces.
  assert.equal(sameRowProps({ onChoose: () => {} }, { onChoose: () => {} }), false);
  // An array, a date or a class instance is not a set of props.
  assert.equal(sameRowProps({ values: ["a"] }, { values: ["a"] }), false);
});

test("the cache hands back the props it had while the new ones draw the same", () => {
  const keep = createItemPropsCache();
  const first = keep("a", item(false));
  assert.equal(keep("a", item(false)), first);
  const changed = item(true);
  assert.equal(keep("a", changed), changed);
  assert.equal(keep("a", item(true)), changed);
  // Each key keeps its own.
  const other = item(false);
  assert.equal(keep("b", other), other);
});

test("a cache with a limit keeps the props asked for last, and forgets the rest", () => {
  const keep = createItemPropsCache(2);
  const a = keep("a", item(false));
  const b = keep("b", item(false));
  // Asked for again, so `b` is now the one asked for longest ago.
  assert.equal(keep("a", item(false)), a);
  keep("c", item(false));
  assert.equal(keep("a", item(false)), a);
  // Forgotten: the props given are handed back, though they draw what the earlier ones did.
  const again = item(false);
  assert.equal(keep("b", again), again);
  assert.notEqual(again, b);
});

test("a cache with a limit that holds a whole draw hands every row its props back", () => {
  const keep = createItemPropsCache(6);
  const keys = ["a", "b", "c", "d", "e", "f"];
  const first = keys.map((key) => keep(key, item(false)));
  for (let draw = 0; draw < 3; draw++) {
    assert.deepEqual(
      keys.map((key) => keep(key, item(false)) === first[keys.indexOf(key)]),
      keys.map(() => true),
    );
  }
});
