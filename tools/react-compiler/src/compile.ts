// React Compiler, as every React library and app of this repository runs it: with its default
// options, for React 19. The apps run it in their bundlers (Expo's Babel preset, Vite's Babel
// plugin); this module runs it for the two things a bundler does not do, which are to check that
// every component and hook of a library compiles (check.ts), and to compile a library's published
// JavaScript.
//
// The compiler leaves out, without a word, a component or a hook it cannot follow: one that reads
// a ref while it renders, or changes a value after it handed it to React. The component still
// works, and is drawn again in full each time. `compile` reports each of those, so that leaving
// one out is a failure and not a guess.

import { createRequire } from "node:module";
import { transformSync } from "@babel/core";

const resolve = createRequire(import.meta.url).resolve;

/** A component or a hook the compiler did not compile. */
export type Failure = {
  /** The line its function starts on. */
  line: number | undefined;
  /** The line the compiler stopped at, and why. */
  at: number | undefined;
  reason: string;
};

export type Compiled = {
  code: string;
  /** How many components and hooks were compiled. */
  compiled: number;
  /** How many opted out with `"use no memo"`. */
  optedOut: number;
  failures: Failure[];
};

type Location = { start?: { line?: number } } | null | undefined;

// The events of the compiler's logger, as far as this module reads them. An error is either a
// detail with its own place, or a diagnostic whose details have places.
type CompilerEvent = {
  kind: string;
  fnLoc?: Location;
  reason?: string;
  data?: string;
  detail?: {
    reason?: string;
    loc?: Location;
    options?: { reason?: string; details?: { loc?: Location }[] };
  };
};

/**
 * Compiles the components and hooks of one module.
 *
 * @param syntax `typescript` for a source file as it is written, which stays TypeScript: the
 *   check reads only what failed. `jsx` for JavaScript that still has its JSX, which is then
 *   turned into calls to React's JSX runtime, as the last step of a library's build. The
 *   compiler must see the JSX itself: to it a call to the runtime is any function call, which
 *   might change what it is given.
 */
export function compile(code: string, file: string, syntax: "typescript" | "jsx"): Compiled {
  const events: CompilerEvent[] = [];
  const logger = { logEvent: (_file: string | null, event: CompilerEvent) => events.push(event) };
  const result = transformSync(code, {
    filename: file,
    babelrc: false,
    configFile: false,
    // The compiler's own plugin goes first: it reads the source as it was written.
    plugins: [
      ...(syntax === "typescript"
        ? [[resolve("@babel/plugin-syntax-typescript"), { isTSX: file.endsWith("x") }]]
        : []),
      // A function it cannot compile is left as it was and reported, and the rest of the module
      // is compiled.
      [resolve("babel-plugin-react-compiler"), { panicThreshold: "none", logger }],
      ...(syntax === "jsx"
        ? [[resolve("@babel/plugin-transform-react-jsx"), { runtime: "automatic" }]]
        : []),
    ],
  });
  if (result?.code == null) throw new Error(`Babel returned nothing for ${file}`);

  // A function with several problems logs an event for each: one failure, with the first.
  const failures = new Map<number | undefined, Failure>();
  let compiled = 0;
  let optedOut = 0;
  for (const event of events) {
    if (event.kind === "CompileSuccess") compiled += 1;
    else if (event.kind === "CompileSkip") optedOut += 1;
    else if (event.kind === "CompileError" || event.kind === "PipelineError") {
      const line = event.fnLoc?.start?.line;
      if (failures.has(line)) continue;
      const detail = event.detail;
      failures.set(line, {
        line,
        at: (detail?.options?.details?.[0]?.loc ?? detail?.loc)?.start?.line,
        reason: detail?.options?.reason ?? detail?.reason ?? event.data ?? "not compiled",
      });
    }
  }
  return { code: result.code, compiled, optedOut, failures: [...failures.values()] };
}

/** The failures of a module, one to a line, for an error's message. */
export function describe(file: string, failures: readonly Failure[]): string[] {
  return failures.map(
    ({ line, at, reason }) =>
      `${file}:${at ?? line ?? 1}: ${reason}${at !== undefined && line !== undefined && at !== line ? ` (in the function at line ${line})` : ""}`,
  );
}
