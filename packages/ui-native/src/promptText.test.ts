import assert from "node:assert/strict";
import { test } from "node:test";
import { caretAfterEdit, promptEdited, promptHeights, triggerBefore } from "./promptText.ts";

function edited(previous: string, next: string, selectionEnd: number) {
  const values: string[] = [];
  const triggers: [string, string][] = [];
  promptEdited(
    { previous, next, selectionEnd },
    {
      onChange: (value) => values.push(value),
      onTrigger: (trigger, query) => triggers.push([trigger, query]),
    },
  );
  return { values, triggers };
}

// behavior: PromptInput.entersText
test("an edit anywhere in the text reports the whole of it, once", () => {
  assert.deepEqual(edited("see  docs", "see the docs", 4).values, ["see the docs"]);
  assert.deepEqual(edited("a", "", 1).values, [""]);
  assert.deepEqual(edited("one", "one\ntwo", 3).values, ["one\ntwo"]);
});

// behavior: PromptInput.reportsTriggers
test("a trigger at the start of a word is reported with the text typed after it", () => {
  assert.deepEqual(edited("", "/", 0).triggers, [["/", ""]]);
  assert.deepEqual(edited("ask @a", "ask @al", 6).triggers, [["@", "al"]]);
  assert.deepEqual(edited("line\n@a", "line\n@al", 7).triggers, [["@", "al"]]);
  // In a word it is a path or an address.
  assert.deepEqual(edited("me@a", "me@ac", 4).triggers, []);
  assert.deepEqual(edited("@al", "@al ", 3).triggers, []);
});

test("a trigger is read before the caret, and not at the end of the text", () => {
  assert.deepEqual(edited("ask @a about it", "ask @al about it", 6).triggers, [["@", "al"]]);
  // The end of the text looks like a trigger, and the person types elsewhere.
  assert.deepEqual(edited("ak about @al", "ask about @al", 1).triggers, []);
  assert.deepEqual(edited("ask @alb about", "ask @al about", 8).triggers, [["@", "al"]]);
});

test("the caret is found whether the selection was reported before the edit or after it", () => {
  assert.equal(caretAfterEdit("@a cd", "@ab cd", 2), 3);
  assert.equal(caretAfterEdit("@a cd", "@ab cd", 3), 3);
  // Typed first among equal letters, last, and by a selection far from both.
  assert.equal(caretAfterEdit("aa", "aaa", 0), 1);
  assert.equal(caretAfterEdit("aa", "aaa", 2), 3);
  assert.equal(caretAfterEdit("xaay", "xaaay", 0), 4);
  // Deleted backward and forward, replaced by a paste, and given a new text by the app.
  assert.equal(caretAfterEdit("abc", "ab", 3), 2);
  assert.equal(caretAfterEdit("abc", "ac", 1), 1);
  assert.equal(caretAfterEdit("one two", "one three", 7), 9);
  assert.equal(caretAfterEdit("", "@al", 40), 3);
  assert.deepEqual(triggerBefore("@al b", 3), { trigger: "@", query: "al" });
});

// behavior: PromptInput.growsWithText
test("the field is two lines tall at least and eight at most, at any text size", () => {
  assert.deepEqual(promptHeights(24, 1, 4), { minHeight: 56, maxHeight: 200 });
  assert.deepEqual(promptHeights(24, 1.5, 4), { minHeight: 80, maxHeight: 296 });
});
