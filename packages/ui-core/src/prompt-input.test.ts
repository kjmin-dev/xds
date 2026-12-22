import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { detectPromptTrigger, submitsPrompt } from "./prompt-input.ts";

test("a trigger is read before the caret, not at the end of the text", () => {
  const text = "ask @ali about /deploy today";
  assert.deepEqual(detectPromptTrigger(text, 8), { trigger: "@", query: "ali" });
  assert.deepEqual(detectPromptTrigger(text, 6), { trigger: "@", query: "a" });
  assert.deepEqual(detectPromptTrigger(text, 22), { trigger: "/", query: "deploy" });
  assert.equal(detectPromptTrigger(text, 12), null);
  assert.equal(detectPromptTrigger(text), null);
});

test("a trigger starts a word: an address and a path have none", () => {
  assert.equal(detectPromptTrigger("mail ada@example.com"), null);
  assert.equal(detectPromptTrigger("src/index"), null);
  assert.deepEqual(detectPromptTrigger("one\n/he"), { trigger: "/", query: "he" });
});

const enter = { key: "Enter", shiftKey: false, isComposing: false, keyCode: 13 };
const page = globalThis as { matchMedia?: unknown };

afterEach(() => {
  delete page.matchMedia;
});

test("Enter submits, and Shift+Enter and an input method's Enter do not", () => {
  assert.equal(submitsPrompt(enter), true);
  assert.equal(submitsPrompt({ ...enter, key: "a" }), false);
  assert.equal(submitsPrompt({ ...enter, shiftKey: true }), false);
  assert.equal(submitsPrompt({ ...enter, isComposing: true }), false);
  // Safari's, after the composition ended.
  assert.equal(submitsPrompt({ ...enter, keyCode: 229 }), false);
});

test("Enter on a touch screen's keyboard starts a line", () => {
  page.matchMedia = () => ({ matches: false });
  assert.equal(submitsPrompt(enter), false);
  page.matchMedia = () => ({ matches: true });
  assert.equal(submitsPrompt(enter), true);
});
