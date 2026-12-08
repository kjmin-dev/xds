// The live examples of the touch-only components, checked the way a reader meets them in the
// frame: by role, accessible name, ARIA state and the keyboard. They are React Native components
// that react-native-web draws, and what it turns their props into is what a reader gets, so a
// change on either side that loses a role, a state or the focus trap fails here.

import { colors } from "@acme/tokens";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { Animated } from "react-native";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { NativeDemoName } from "../src/demos/native-names.ts";
import { NativeDemo } from "../src/demos/native.tsx";

let root: Root | undefined;

afterEach(async () => {
  await commands.releasePointer();
  root?.unmount();
  root = undefined;
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

function mount(name: NativeDemoName) {
  const screen = document.body.appendChild(document.createElement("main"));
  // The frame's page fills the frame; here the screen fills the viewport.
  screen.style.cssText = "position: fixed; inset: 0;";
  root = createRoot(screen);
  flushSync(() => root?.render(<NativeDemo name={name} />));
}

const focused = () => document.activeElement;

describe("TopBar", () => {
  test("Tab goes to the back button, the trailing action, then the screen", async () => {
    mount("top-bar");
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("button", { name: "Back" })).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("button", { name: "Edit" })).toHaveFocus();
    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("button", { name: "Notifications" })).toHaveFocus();
  });

  test("the title is a heading", async () => {
    mount("top-bar");
    await expect.element(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  });

  test("the colors follow the site's mode, not the system's", async () => {
    mount("top-bar");
    const title = () =>
      getComputedStyle(page.getByRole("heading", { name: "Settings" }).element()).color;
    document.documentElement.dataset.theme = "light";
    await expect.poll(title).toBe(hexToRgb(colors.light.topBarText));
    document.documentElement.dataset.theme = "dark";
    await expect.poll(title).toBe(hexToRgb(colors.dark.topBarText));
  });
});

describe("TabBar", () => {
  test("its tabs are tabs, and aria-selected follows the selection", async () => {
    mount("tab-bar");
    const home = page.getByRole("tab", { name: "Home" });
    const search = page.getByRole("tab", { name: "Search" });
    await expect.element(page.getByRole("tablist")).toBeVisible();
    await expect.element(page.getByRole("tab")).toHaveLength(3);
    await expect.element(home).toHaveAttribute("aria-selected", "true");
    await expect.element(search).toHaveAttribute("aria-selected", "false");

    await search.click();
    await expect.element(search).toHaveAttribute("aria-selected", "true");
    await expect.element(home).toHaveAttribute("aria-selected", "false");
    await expect.element(page.getByRole("heading", { name: "Search" })).toBeVisible();
  });

  test("Enter on a tab selects it", async () => {
    mount("tab-bar");
    const profile = page.getByRole("tab", { name: "Profile" });
    (profile.element() as HTMLElement).focus();
    await expect.element(profile).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(profile).toHaveAttribute("aria-selected", "true");
  });

  test("it casts a shadow", async () => {
    mount("tab-bar");
    const shadow = getComputedStyle(page.getByRole("tablist").element()).boxShadow;
    // react-native-web builds a box-shadow from the shadow props only when they are in one
    // style object; split across two, it writes a shadow with no offset and no blur.
    const lengths = [...shadow.matchAll(/(-?[\d.]+)px/g)].map(([, value]) => Number(value));
    expect(shadow).not.toBe("none");
    expect(lengths.slice(0, 3).some((value) => value !== 0)).toBe(true);
  });
});

describe("NavigationRail", () => {
  test("its destinations are tabs, and clicking updates selection and screen heading", async () => {
    mount("navigation-rail");
    const home = page.getByRole("tab", { name: "Home" });
    const search = page.getByRole("tab", { name: "Search" });
    const navigation = page.getByRole("navigation", { name: "Main navigation" });
    await expect.element(navigation).toBeVisible();
    await expect.element(navigation.getByRole("tablist")).toBeVisible();
    await expect.element(page.getByRole("tab")).toHaveLength(3);
    await expect.element(home).toHaveAttribute("aria-selected", "true");
    await expect.element(search).toHaveAttribute("aria-selected", "false");

    await search.click();
    await expect.element(search).toHaveAttribute("aria-selected", "true");
    await expect.element(home).toHaveAttribute("aria-selected", "false");
    await expect.element(page.getByRole("heading", { name: "Search" })).toBeVisible();
  });
});

describe("BottomSheet", () => {
  test.each(["light", "dark"])(
    "%s: follows the held pointer even when stopping the native animation never returns its value",
    async (scheme) => {
      holdNativeValueQuery();
      document.documentElement.dataset.theme = scheme;
      mount("bottom-sheet");
      await page.getByRole("button", { name: "Share" }).click();
      const title = page.getByRole("heading", { name: "Share report" });
      await expect.element(title).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 500));
      const top = title.element().getBoundingClientRect().top;

      // Checking only after release misses the bug: distance-based dismissal still works.
      await drag(title.element(), 40, false);
      await expect
        .poll(() => title.element().getBoundingClientRect().top)
        .toBeGreaterThan(top + 20);
      await commands.releasePointer();
      await expect
        .poll(() => Math.abs(title.element().getBoundingClientRect().top - top))
        .toBeLessThan(1);

      // A new drag starts from the returned position.
      await drag(title.element(), 40, false);
      await expect
        .poll(() => title.element().getBoundingClientRect().top)
        .toBeGreaterThan(top + 20);
      await commands.releasePointer();
      await expect
        .poll(() => Math.abs(title.element().getBoundingClientRect().top - top))
        .toBeLessThan(1);
      await drag(title.element(), 180);
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    },
  );

  test("takes over from the entrance and return positions without waiting for a value query", async () => {
    const stopping = holdNativeValueQuery();
    const timing = vi.spyOn(Animated, "timing");
    const spring = Animated.spring;
    // Slow the real spring so a browser gesture can reliably interrupt it halfway through.
    vi.spyOn(Animated, "spring").mockImplementation((value, config) =>
      spring(value, {
        ...config,
        stiffness: 4,
        damping: 4,
        mass: 1,
        overshootClamping: true,
        restDisplacementThreshold: 0.001,
        restSpeedThreshold: 0.005,
      }),
    );
    mount("bottom-sheet");
    await page.getByRole("button", { name: "Share" }).click();
    const title = page.getByRole("heading", { name: "Share report" });
    await expect.element(title).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 800));
    const entering = title.element().getBoundingClientRect().top;
    await drag(title.element(), 40, false);
    const held = title.element().getBoundingClientRect().top;
    expect(held).toBeGreaterThan(entering + 5);
    expect(held).toBeLessThan(entering + 45);
    // It stays at the finger while held, instead of continuing the interrupted entrance.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(Math.abs(title.element().getBoundingClientRect().top - held)).toBeLessThan(1);
    await commands.releasePointer();

    await new Promise((resolve) => setTimeout(resolve, 300));
    const returning = title.element().getBoundingClientRect().top;
    expect(returning).toBeLessThan(held - 5);
    await drag(title.element(), 40, false);
    const heldAgain = title.element().getBoundingClientRect().top;
    expect(heldAgain).toBeGreaterThan(returning + 5);
    expect(heldAgain).toBeLessThan(returning + 45);
    await commands.releasePointer();
    await expect.element(page.getByRole("dialog")).toBeVisible();
    expect(timing).not.toHaveBeenCalled();
    const progress = stopping.mock.contexts.at(-1);
    if (!(progress instanceof Animated.Value))
      throw new Error("the sheet did not stop its animation");
    expect(progress.hasListeners()).toBe(true);
    flushSync(() => root?.unmount());
    root = undefined;
    expect(progress.hasListeners()).toBe(false);
  });

  test("opens, settles, and closes with a critically damped native spring after layout", async () => {
    const timing = vi.spyOn(Animated, "timing");
    const spring = Animated.spring;
    const seen: { toValue: unknown; native: boolean; clamped: boolean; height: number }[] = [];
    vi.spyOn(Animated, "spring").mockImplementation((value, config) => {
      const dialog = document.querySelector('[role="dialog"]');
      seen.push({
        toValue: config.toValue,
        native: config.useNativeDriver,
        clamped: Boolean(config.overshootClamping),
        height: dialog ? dialog.getBoundingClientRect().height : 0,
      });
      return spring(value, config);
    });
    mount("bottom-sheet");
    await page.getByRole("button", { name: "Share" }).click();
    const title = page.getByRole("heading", { name: "Share report" });
    await expect.element(title).toBeVisible();
    // Filter out the trigger Button's own press-scale spring (`toValue: 0.97 | 1`).
    await expect.poll(() => seen.some((call) => call.toValue === 0)).toBe(true);
    const entered = seen.find((call) => call.toValue === 0);
    expect(entered).toMatchObject({ toValue: 0, native: true, clamped: true });
    expect(entered?.height).toBeGreaterThan(0);

    await new Promise((resolve) => setTimeout(resolve, 500));
    seen.length = 0;
    await drag(title.element(), 20);
    await expect.poll(() => seen.length).toBeGreaterThanOrEqual(1);
    expect(seen.at(-1)).toMatchObject({ toValue: 0, native: true, clamped: true });

    await new Promise((resolve) => setTimeout(resolve, 250));
    seen.length = 0;
    await drag(title.element(), 200);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(seen.at(-1)).toMatchObject({ toValue: 1, native: true, clamped: true });
    expect(timing).not.toHaveBeenCalled();
  });

  test("Enter on the trigger opens a modal dialog that keeps focus inside it", async () => {
    mount("bottom-sheet");
    const share = page.getByRole("button", { name: "Share" });
    await userEvent.keyboard("{Tab}");
    await expect.element(share).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    const dialog = page.getByRole("dialog");
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).toHaveAttribute("aria-modal", "true");
    await expect.element(page.getByRole("heading", { name: "Share report" })).toBeVisible();

    // More presses than the sheet has stops, so focus would have left it if it could.
    const visited = new Set<string>();
    for (let press = 0; press < 6; press++) {
      await userEvent.keyboard("{Tab}");
      await expect.poll(() => dialog.element().contains(focused())).toBe(true);
      visited.add(focused()?.getAttribute("aria-label") ?? focused()?.textContent ?? "");
    }
    expect(visited).toContain("Copy link");
  });

  test("Escape closes it, and focus goes back to the trigger", async () => {
    mount("bottom-sheet");
    const share = page.getByRole("button", { name: "Share" });
    await userEvent.keyboard("{Tab}");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("dialog")).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(share).toHaveFocus();
  });

  test("A drag down on its title closes it; a short one leaves it open, and a press still works", async () => {
    mount("bottom-sheet");
    await userEvent.click(page.getByRole("button", { name: "Share" }));
    const title = page.getByRole("heading", { name: "Share report" });
    await expect.element(title).toBeVisible();
    // The sheet slides in first; a drag that starts while it moves starts from where it is.
    await new Promise((resolve) => setTimeout(resolve, 500));

    await drag(title.element(), 20);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect.element(page.getByRole("dialog")).toBeVisible();

    await drag(title.element(), 200);
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Share" }));
    await userEvent.click(page.getByRole("button", { name: "Copy link" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  });
});

function holdNativeValueQuery() {
  // Android's native Animated queue can hold getValue until the next write. Keep the
  // real animation and gestures, but reproduce that missing stopAnimation callback.
  // oxlint-disable-next-line typescript/unbound-method -- Called below with its Animated.Value receiver.
  const stop = Animated.Value.prototype.stopAnimation;
  return vi.spyOn(Animated.Value.prototype, "stopAnimation").mockImplementation(function (
    this: Animated.Value,
  ) {
    stop.call(this);
  });
}

/** A mouse drag straight down from the middle of `element` (`dragDown` in vitest.config.ts). */
async function drag(element: Element, distance: number, release = true) {
  const box = element.getBoundingClientRect();
  await commands.dragDown(box.left + box.width / 2, box.top + box.height / 2, distance, release);
}

declare module "vitest/browser" {
  interface BrowserCommands {
    dragDown: (x: number, y: number, distance: number, release?: boolean) => Promise<void>;
    releasePointer: () => Promise<void>;
  }
}

/** `#rrggbb` as getComputedStyle writes it. */
function hexToRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
