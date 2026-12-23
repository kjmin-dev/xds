import assert from "node:assert/strict";
import { test } from "node:test";
import { hasSourcePreview } from "./sources.ts";

test("a source with neither a domain nor a snippet has no preview", () => {
  const source = { id: "a", title: "Spec" };
  assert.equal(hasSourcePreview(source), false);
  assert.equal(hasSourcePreview({ ...source, url: "not a url" }), false);
  assert.equal(hasSourcePreview({ ...source, url: "https://www.w3.org/TR/" }), true);
  assert.equal(hasSourcePreview({ ...source, domain: "w3.org" }), true);
  assert.equal(hasSourcePreview({ ...source, snippet: "Patterns" }), true);
});
