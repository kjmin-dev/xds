import assert from "node:assert/strict";
import { test } from "node:test";
import {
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
