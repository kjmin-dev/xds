import assert from "node:assert/strict";
import { test } from "node:test";
import { compile, describe } from "./compile.ts";

test("compiles a component and counts it", () => {
  const result = compile(
    `export function Label({ text }: { text: string }) {
  return <span>{text.toUpperCase()}</span>;
}
`,
    "Label.tsx",
    "typescript",
  );
  assert.equal(result.compiled, 1);
  assert.deepEqual(result.failures, []);
  assert.match(result.code, /react\/compiler-runtime/);
  // The check reads only what failed: the source stays TypeScript, with its JSX.
  assert.match(result.code, /<span>/);
});

test("reports a component that reads a ref while it renders", () => {
  const result = compile(
    `import { useRef } from "react";

export function Count() {
  const renders = useRef(0);
  renders.current += 1;
  return <span>{renders.current}</span>;
}
`,
    "Count.tsx",
    "typescript",
  );
  assert.equal(result.compiled, 0);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0]?.line, 3);
  assert.match(describe("Count.tsx", result.failures)[0] ?? "", /^Count\.tsx:5: .*ref/i);
});

test("counts a function that opts out, and does not fail it", () => {
  const result = compile(
    `export function Clock() {
  "use no memo";
  return <span>{Date.now()}</span>;
}
`,
    "Clock.tsx",
    "typescript",
  );
  assert.deepEqual([result.compiled, result.optedOut, result.failures.length], [0, 1, 0]);
});

test("turns the JSX of emitted JavaScript into calls to the runtime, after compiling it", () => {
  const result = compile(
    `export function Label({ text }) {
  return <span>{text.toUpperCase()}</span>;
}
`,
    "Label.jsx",
    "jsx",
  );
  assert.equal(result.compiled, 1);
  assert.match(result.code, /react\/compiler-runtime/);
  assert.match(result.code, /react\/jsx-runtime/);
  assert.doesNotMatch(result.code, /<span>/);
});
