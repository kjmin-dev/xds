import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { codeTokens } from "./codeTokens.ts";

const { cases } = JSON.parse(
  readFileSync(new URL("../../../design/language-cases.json", import.meta.url), "utf8"),
) as { cases: { language: string; code: string; tokens: [string, string][] }[] };

test("the parts of code are found as in the cases every client is held to", () => {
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
