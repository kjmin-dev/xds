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

/**
 * Runs `check` in a page of only what the cache of the root's properties follows: `styles` are
 * the root's properties, `reads` counts the times a style is computed, and the rest are the
 * changes the browser tells of.
 */
function withRootCss(
  check: (page: {
    root: Element;
    styles: Record<string, string>;
    reads: () => number;
    /** An observed change, told of at once or, not `told`, waiting for the end of the task. */
    mutate: (told?: boolean) => void;
    load: (localName: string) => void;
    prefer: (query: string) => void;
    observed: { target: unknown; options: MutationObserverInit | undefined }[];
    listeners: () => number;
  }) => void,
) {
  const names = ["document", "getComputedStyle", "MutationObserver", "matchMedia"] as const;
  const before = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const root = {} as Element;
  const styles: Record<string, string> = {};
  const observed: { target: unknown; options: MutationObserverInit | undefined }[] = [];
  const listeners = new Set<object>();
  const target = () => {
    const own = new Set<(event: unknown) => void>();
    return {
      addEventListener(
        _type: string,
        listener: (event: unknown) => void,
        { signal }: { signal: AbortSignal },
      ) {
        own.add(listener);
        listeners.add(listener);
        signal.addEventListener("abort", () => {
          own.delete(listener);
          listeners.delete(listener);
        });
      },
      tell: (event: unknown) => {
        for (const listener of own) listener(event);
      },
    };
  };
  const media = new Map<string, ReturnType<typeof target>>();
  const page = { ...target(), documentElement: root, head: {} };
  let computed = 0;
  let waiting: object[] = [];
  let notify = () => {};
  const fakes = {
    document: page,
    getComputedStyle: (element: Element) => {
      computed += 1;
      return {
        fontSize: "16px",
        getPropertyValue: (name: string) => (element === root ? (styles[name] ?? "") : "12px"),
      };
    },
    MutationObserver: class {
      constructor(callback: () => void) {
        notify = callback;
      }
      observe(node: unknown, options?: MutationObserverInit) {
        observed.push({ target: node, options });
      }
      takeRecords() {
        const records = waiting;
        waiting = [];
        return records;
      }
      disconnect() {}
    },
    matchMedia: (query: string) => {
      const list = media.get(query) ?? target();
      media.set(query, list);
      return list;
    },
  };
  try {
    clearCssPropertyCache();
    for (const name of names) {
      Object.defineProperty(globalThis, name, { value: fakes[name], configurable: true });
    }
    check({
      root,
      styles,
      reads: () => computed,
      mutate: (told = true) => {
        if (told) notify();
        else waiting.push({});
      },
      load: (localName) => page.tell({ target: { localName } }),
      prefer: (query) => {
        const list = media.get(query);
        assert.ok(list, `${query} is not followed`);
        list.tell({});
      },
      observed,
      listeners: () => listeners.size,
    });
  } finally {
    clearCssPropertyCache();
    for (const [index, name] of names.entries()) {
      const descriptor = before[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
}

test("readCssPx and readCssMs compute the root's style once for each property", () => {
  withRootCss(({ root, styles, reads }) => {
    styles["--acme-space-1"] = "8px";
    styles["--acme-motion-duration-toast"] = "0.5s";
    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    assert.equal(readCssPx(root, "--acme-space-1", 4), 8);
    assert.equal(reads(), 1);
    assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 500);
    assert.equal(readCssMs(null, "--acme-motion-duration-toast", 4000), 500);
    assert.equal(reads(), 2);
    // Any other element's is its own, and may change with any of its ancestors'.
    const child = {} as Element;
    assert.equal(readCssPx(child, "--acme-space-1", 4), 12);
    assert.equal(readCssPx(child, "--acme-space-1", 4), 12);
    assert.equal(reads(), 4);
  });
});

test("the root's properties are read again after a change to its attributes", () => {
  withRootCss(({ root, styles, reads, mutate, observed }) => {
    styles["--acme-space-1"] = "8px";
    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    const filter = observed.find(({ target }) => target === root)?.options?.attributeFilter;
    for (const name of ["theme", "contrast", "density", "motion"]) {
      assert.ok(filter?.includes(`data-${name}`), name);
    }
    assert.ok(filter?.includes("style"));
    assert.ok(filter?.includes("class"));
    styles["--acme-space-1"] = "16px";
    mutate();
    assert.equal(readCssPx(null, "--acme-space-1", 4), 16);
    // Changed and read in one task, before the observer is told.
    styles["--acme-space-1"] = "20px";
    mutate(false);
    assert.equal(readCssPx(null, "--acme-space-1", 4), 20);
    assert.equal(readCssPx(null, "--acme-space-1", 4), 20);
    assert.equal(reads(), 3);
  });
});

test("the root's properties are read again after a stylesheet loads or the head changes", () => {
  withRootCss(({ styles, reads, mutate, load, observed }) => {
    // Read before any stylesheet is there.
    assert.equal(readCssPx(null, "--acme-space-1", 4), 4);
    styles["--acme-space-1"] = "8px";
    load("img");
    assert.equal(readCssPx(null, "--acme-space-1", 4), 4);
    assert.equal(reads(), 1);
    load("link");
    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    styles["--acme-space-1"] = "10px";
    load("style");
    assert.equal(readCssPx(null, "--acme-space-1", 4), 10);
    const head = observed.find(({ target }) => target === document.head)?.options;
    assert.ok(head?.childList && head.characterData && head.subtree);
    delete styles["--acme-space-1"];
    mutate();
    assert.equal(readCssPx(null, "--acme-space-1", 4), 4);
  });
});

test("the root's properties are read again after a preference changes", () => {
  withRootCss(({ styles, prefer }) => {
    for (const [index, query] of [
      "(prefers-reduced-motion: reduce)",
      "(prefers-contrast: more)",
      "(prefers-color-scheme: dark)",
      "(pointer: coarse)",
    ].entries()) {
      readCssMs(null, "--acme-motion-duration-fast", 120);
      styles["--acme-motion-duration-fast"] = `${index}ms`;
      prefer(query);
      assert.equal(readCssMs(null, "--acme-motion-duration-fast", 120), index);
    }
  });
});

test("clearCssPropertyCache forgets the properties and what is followed for them", () => {
  withRootCss(({ styles, listeners }) => {
    styles["--acme-space-1"] = "8px";
    assert.equal(readCssPx(null, "--acme-space-1", 4), 8);
    assert.ok(listeners() > 0);
    styles["--acme-space-1"] = "20px";
    clearCssPropertyCache();
    assert.equal(listeners(), 0);
    assert.equal(readCssPx(null, "--acme-space-1", 4), 20);
  });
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
