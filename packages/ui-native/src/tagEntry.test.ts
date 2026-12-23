import assert from "node:assert/strict";
import { test } from "node:test";
import { addTag, tagSuggestions } from "./tagEntry.ts";

const rules = { allowDuplicates: false };

// behavior: TagInput.addsTyped
test("what is typed becomes a tag, once and up to the limit", () => {
  assert.deepEqual(addTag(["react"], " swift ", rules), ["react", "swift"]);
  assert.equal(addTag(["react"], "   ", rules), undefined);
  assert.equal(addTag(["React"], "react", rules), undefined, "the same tag in another case");
  assert.deepEqual(addTag(["React"], "react", { allowDuplicates: true }), ["React", "react"]);
  assert.deepEqual(addTag(["a"], "b", { ...rules, maxTags: 2 }), ["a", "b"]);
  assert.equal(addTag(["a", "b"], "c", { ...rules, maxTags: 2 }), undefined);
});

// behavior: TagInput.suggests
test("the suggestions hold what is typed, without the tags there are", () => {
  const known = ["React", "React Native", "Swift", "Flutter"];
  assert.deepEqual(tagSuggestions(known, "", [], rules), known, "all of them before a letter");
  assert.deepEqual(tagSuggestions(known, " NAT ", [], rules), ["React Native"]);
  assert.deepEqual(tagSuggestions(known, "rea", ["react"], rules), ["React Native"]);
  assert.deepEqual(tagSuggestions(known, "rea", ["react"], { allowDuplicates: true }), [
    "React",
    "React Native",
  ]);
  assert.deepEqual(tagSuggestions(known, "", ["a"], { ...rules, maxTags: 1 }), []);
  assert.deepEqual(tagSuggestions(undefined, "a", [], rules), []);
});
