import assert from "node:assert/strict";
import { test } from "node:test";
import { addTagValue, filterTagSuggestions, tagInputKey, takeTypedComma } from "./tag-input.ts";

const closed = { open: false, active: -1 };
const open = (active = -1) => ({ open: true, active });
const matches = ["Kotlin", "React"];
const press = (key: string, state = open(), draft = "", isComposing = false) =>
  tagInputKey({ key, isComposing }, { draft, tags: 1, matches, state });

test("a tag is added once, trimmed and up to the limit", () => {
  assert.deepEqual(addTagValue(["Rust"], " Swift "), ["Rust", "Swift"]);
  assert.equal(addTagValue(["Rust"], "rust"), null);
  assert.deepEqual(addTagValue(["Rust"], "rust", { allowDuplicates: true }), ["Rust", "rust"]);
  assert.equal(addTagValue(["Rust"], "Swift", { maxTags: 1 }), null);
});

test("suggestions hold what was typed and leave out what was chosen", () => {
  const all = ["Kotlin", "React", "Rust"];
  assert.deepEqual(filterTagSuggestions(all, "", ["rust"]), ["Kotlin", "React"]);
  assert.deepEqual(filterTagSuggestions(all, " REA", []), ["React"]);
  assert.deepEqual(filterTagSuggestions(all, "rust", ["rust"], true), ["Rust"]);
});

test("the arrow keys go round the suggestions, and open the list", () => {
  assert.deepEqual(press("ArrowDown"), { type: "suggestions", state: open(0) });
  assert.deepEqual(press("ArrowDown", open(1)), { type: "suggestions", state: open(0) });
  assert.deepEqual(press("ArrowUp"), { type: "suggestions", state: open(1) });
  assert.deepEqual(press("ArrowDown", closed), { type: "suggestions", state: open(0) });
  // Fewer matches than the one reached, since the person typed on.
  assert.deepEqual(press("ArrowUp", open(9)), { type: "suggestions", state: open(0) });
});

test("Enter adds the suggestion reached, or what was typed", () => {
  assert.deepEqual(press("Enter", open(1), "re"), { type: "add", tag: "React" });
  assert.deepEqual(press("Enter", open(), "re"), { type: "add", tag: "re" });
  assert.deepEqual(press("Enter", { open: false, active: 1 }, "re"), { type: "add", tag: "re" });
  // Nothing to add: the key is the form's.
  assert.equal(press("Enter"), undefined);
  assert.equal(press("Enter", open(1), "re", true), undefined);
  // Safari marks the Enter that ends a composition with this code alone.
  const ending = { key: "Enter", isComposing: false, keyCode: 229 };
  const field = { draft: "re", tags: 1, matches, state: open() };
  assert.equal(tagInputKey(ending, field), undefined);
});

test("Escape closes the list, and is the page's once it is closed", () => {
  assert.deepEqual(press("Escape", open(1)), { type: "suggestions", state: closed });
  assert.equal(press("Escape", closed), undefined);
});

test("Backspace removes the last tag only in an empty field", () => {
  assert.deepEqual(press("Backspace"), { type: "remove-last" });
  assert.equal(press("Backspace", open(), "a"), undefined);
});

/** A field of the DOM as far as `takeTypedComma` reads and writes one. */
const field = (value: string, caret = value.length) => {
  const element = {
    value,
    selectionStart: caret,
    setSelectionRange: (start: number) => {
      element.selectionStart = start;
    },
  };
  return element as unknown as HTMLInputElement;
};
const typed = { type: "input", inputType: "insertText", data: ",", isComposing: false };
const ended = (data: string) => ({ type: "compositionend", data });
const refuse = () => false;

/** The text that became a tag, and what is left in the field. */
function take(event: Parameters<typeof takeTypedComma>[0], input: HTMLInputElement) {
  const tags: string[] = [];
  const taken = takeTypedComma(event, input, (text) => tags.push(text) > 0);
  return { taken, tags, left: input.value };
}

// behavior: TagInput.takesComposedComma
test("a comma an input method typed makes a tag of the text without it", () => {
  const made = { taken: true, tags: ["서울"], left: "" };
  // After the syllable was taken, and together with it.
  assert.deepEqual(take(typed, field("서울,")), made);
  assert.deepEqual(take(ended("울,"), field("서울,")), made);
  assert.deepEqual(take(typed, field("서,울", 2)), made);
});

test("no other comma makes a tag", () => {
  const kept = (event: Parameters<typeof takeTypedComma>[0], value: string) =>
    assert.deepEqual(take(event, field(value)), { taken: false, tags: [], left: value });
  // The composition is still open.
  kept({ ...typed, inputType: "insertCompositionText", data: "울,", isComposing: true }, "서울,");
  // Pasted, or inside what a composition ends with.
  kept({ ...typed, inputType: "insertFromPaste", data: null }, "a,b,");
  kept(ended("서울,부산"), "서울,부산");
  kept(ended("서,울,"), "서,울,");
  kept(ended("울"), "서울");
  kept(ended(""), "a,");
  // Nothing to make a tag of.
  kept(typed, ",");
});

test("text that is refused stays, without the comma and with the caret where it was", () => {
  const input = field("서,울", 2);
  assert.equal(takeTypedComma(typed, input, refuse), true);
  assert.equal(input.value, "서울");
  assert.equal(input.selectionStart, 1);
});
