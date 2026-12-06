import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleAccordionValue } from "./accordion.ts";

test("toggleAccordionValue toggles single and multiple expanded items", () => {
  assert.deepEqual(toggleAccordionValue([], "a", false), ["a"]);
  assert.deepEqual(toggleAccordionValue(["a"], "b", false), ["b"]);
  assert.deepEqual(toggleAccordionValue(["a"], "a", false), []);
  assert.deepEqual(toggleAccordionValue(["a"], "b", true), ["a", "b"]);
  assert.deepEqual(toggleAccordionValue(["a", "b"], "a", true), ["b"]);
});
