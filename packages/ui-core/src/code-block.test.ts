import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { codeLines, codeTokens } from "./code-block.ts";

const { cases } = JSON.parse(
  readFileSync(new URL("../../../design/language-cases.json", import.meta.url), "utf8"),
) as { cases: { language: string; code: string; tokens: [string, string][] }[] };

test("the parts of code are found as in the cases every client is held to", () => {
  // behavior: CodeBlock.highlightsCode
  for (const { language, code, tokens } of cases) {
    const drawn = codeTokens(code, language);
    assert.deepEqual(
      drawn.filter(({ kind }) => kind).map(({ kind, text }) => [kind, text]),
      tokens,
      `${language}: ${code}`,
    );
    assert.equal(drawn.map(({ text }) => text).join(""), code);
  }
});

test("a part that goes over several lines is colored on each of them", () => {
  assert.deepEqual(codeLines("/* a\r\n\r\nb */ 1", "js"), [
    [{ text: "/* a", kind: "comment" }],
    [],
    [{ text: "b */", kind: "comment" }, { text: " " }, { text: "1", kind: "number" }],
  ]);
  assert.deepEqual(codeLines("", undefined), [[]]);
});
