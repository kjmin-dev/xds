import assert from "node:assert/strict";
import { test } from "node:test";
import { citationHandlers } from "./citation.ts";

const source = { id: "pg", title: "Indexes", domain: "postgresql.org", snippet: "Locks." };

function handlers(item: { id: string; domain?: string; snippet?: string }) {
  const calls: string[] = [];
  const on = citationHandlers(item, "Preview", {
    onSelect: (id) => calls.push(`select ${id}`),
    onPreview: (shown) => {
      assert.equal(shown, item);
      calls.push("preview");
    },
  });
  return { on, calls };
}

// behavior: Sources.previewsCitation
test("a press chooses the source, and a long press or its action previews it", () => {
  const { on, calls } = handlers(source);
  on.onPress();
  on.onLongPress?.();
  assert.deepEqual(on.accessibilityActions, [{ name: "longpress", label: "Preview" }]);
  on.onAccessibilityAction?.({ nativeEvent: { actionName: "longpress" } });
  on.onAccessibilityAction?.({ nativeEvent: { actionName: "activate" } });
  assert.deepEqual(calls, ["select pg", "preview", "preview"]);
});

test("a source of a title alone has no preview, and one with either has", () => {
  const { on } = handlers({ id: "a" });
  assert.deepEqual(Object.keys(on), ["onPress"]);
  assert.ok(handlers({ id: "a", domain: "acme.dev" }).on.onLongPress);
  assert.ok(handlers({ id: "a", snippet: "Text." }).on.onLongPress);
});
