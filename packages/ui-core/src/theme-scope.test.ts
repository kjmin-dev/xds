import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clearCssPropertyCache,
  prefersReducedMotion,
  readCssMs,
  readCssPx,
  readThemeScope,
  underlayLayerStyle,
} from "./theme-scope.ts";

test("underlayLayerStyle extracts --layer-index from object and string styles", () => {
  assert.deepEqual(underlayLayerStyle({ "--layer-index": "2", position: "fixed" }), {
    "--layer-index": "2",
  });
  assert.deepEqual(underlayLayerStyle("position:fixed;--layer-index: 3;top:0"), {
    "--layer-index": "3",
  });
  assert.equal(underlayLayerStyle({ position: "fixed" }), undefined);
  assert.equal(underlayLayerStyle(undefined), undefined);
});

test("readCssPx and readCssMs fall back outside the browser", () => {
  assert.equal(readCssPx(null, "--acme-space-1", 4), 4);
  assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 4000);
});

test("readCssPx and readCssMs cache :root lookups and invalidate on attribute mutation or clear", () => {
  const prevDocument = globalThis.document;
  const prevGetComputedStyle = globalThis.getComputedStyle;
  const prevMutationObserver = globalThis.MutationObserver;
  const root = {} as Element;
  const child = {} as Element;
  const values: Record<string, string> = {
    "--acme-space-1": "8px",
    "--acme-motion-duration-toast": "0.5s",
  };
  let calls = 0;
  let triggerMutation: (() => void) | undefined;
  let observedFilter: string[] | undefined;

  class FakeMutationObserver {
    private readonly cb: () => void;
    constructor(cb: () => void) {
      this.cb = cb;
      triggerMutation = cb;
    }
    observe(_target: Node, options?: MutationObserverInit) {
      observedFilter = options?.attributeFilter;
    }
    disconnect() {}
  }

  try {
    clearCssPropertyCache();
    Object.defineProperty(globalThis, "document", {
      value: { documentElement: root },
      configurable: true,
    });
    Object.defineProperty(globalThis, "MutationObserver", {
      value: FakeMutationObserver,
      configurable: true,
    });
    Object.defineProperty(globalThis, "getComputedStyle", {
      value: (el: Element) => {
        calls += 1;
        return {
          fontSize: "16px",
          getPropertyValue: (prop: string) => (el === child ? "12px" : (values[prop] ?? "")),
        };
      },
      configurable: true,
    });

    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    assert.equal(readCssPx(root, "--acme-space-1", 4), 8);
    assert.equal(calls, 1);

    assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 500);
    assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 500);
    assert.equal(calls, 2);

    assert.ok(observedFilter?.includes("data-theme"));
    assert.ok(observedFilter?.includes("data-contrast"));
    assert.ok(observedFilter?.includes("data-density"));
    assert.ok(observedFilter?.includes("data-motion"));
    assert.ok(observedFilter?.includes("style"));
    assert.ok(observedFilter?.includes("class"));

    // Attribute mutation invalidates the :root cache.
    values["--acme-space-1"] = "16px";
    triggerMutation?.();
    assert.equal(readCssPx(null, "--acme-space-1", 4), 16);
    assert.equal(calls, 3);

    // Explicit clearCssPropertyCache invalidates the cache too.
    values["--acme-space-1"] = "20px";
    clearCssPropertyCache();
    assert.equal(readCssPx(null, "--acme-space-1", 4), 20);
    assert.equal(calls, 4);

    // Non-root elements bypass the :root cache.
    assert.equal(readCssPx(child, "--acme-space-1", 4), 12);
    assert.equal(readCssPx(child, "--acme-space-1", 4), 12);
    assert.equal(calls, 6);
  } finally {
    clearCssPropertyCache();
    Object.defineProperty(globalThis, "document", { value: prevDocument, configurable: true });
    Object.defineProperty(globalThis, "getComputedStyle", {
      value: prevGetComputedStyle,
      configurable: true,
    });
    Object.defineProperty(globalThis, "MutationObserver", {
      value: prevMutationObserver,
      configurable: true,
    });
  }
});

test("readThemeScope and prefersReducedMotion fall back safely outside the browser", () => {
  assert.deepEqual(readThemeScope(null), {});
  assert.equal(prefersReducedMotion(), false);
});

test("prefersReducedMotion honors nearest data-motion attribute over matchMedia", () => {
  const prevDocument = globalThis.document;
  const prevMatchMedia = globalThis.matchMedia;
  const fakeHost = (value: string | null) =>
    ({
      closest: (selector: string) =>
        selector === "[data-motion]" && value !== null ? { getAttribute: () => value } : null,
    }) as unknown as Element;
  try {
    Object.defineProperty(globalThis, "document", {
      value: { documentElement: fakeHost(null) },
      configurable: true,
    });
    Object.defineProperty(globalThis, "matchMedia", {
      value: () => ({ matches: true }),
      configurable: true,
    });
    assert.equal(prefersReducedMotion(fakeHost("reduced")), true);
    assert.equal(prefersReducedMotion(fakeHost("standard")), false);
    assert.equal(prefersReducedMotion(fakeHost(null)), true);
  } finally {
    Object.defineProperty(globalThis, "document", { value: prevDocument, configurable: true });
    Object.defineProperty(globalThis, "matchMedia", { value: prevMatchMedia, configurable: true });
  }
});
