// The behavior tests of a library in parts, which run side by side in Google Chrome. A page of them
// keeps less than one core busy, as it waits for hovers, animations and frames, so four parts take
// well under half the time of one. Each part is an instance of the browser in the library's
// vitest.config.ts, told which it is by `behaviorPart`, and `describeBehavior` runs every fourth
// component's checks in each. This file is read by the configuration, in Node, so it imports
// nothing.

declare module "vitest" {
  interface ProvidedContext {
    /** Which part of the behavior tests a browser runs, from 0. All of them without it. */
    behaviorPart?: number;
  }
}

export const BEHAVIOR_PARTS = 4;

/**
 * The browsers of a library's tests: each runs its part of `behavior`, the library's behavior test
 * file, and the first the package's other test files as well. WebKit runs them all in one: it draws
 * without a graphics card at a cost that several pages at once only share, and a page that waits
 * for its turn to draw misses what the checks look for.
 */
export function behaviorBrowsers(webkit: boolean, behavior: string) {
  if (webkit) return [{ browser: "webkit" as const }];
  return Array.from({ length: BEHAVIOR_PARTS }, (_, part) => ({
    browser: "chromium" as const,
    name: `chromium ${part + 1}/${BEHAVIOR_PARTS}`,
    provide: { behaviorPart: part },
    ...(part === 0 ? {} : { include: [behavior] }),
  }));
}
