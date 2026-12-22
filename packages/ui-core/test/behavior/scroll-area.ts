import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

const region = (name: string) => page.getByRole("region", { name, exact: true });

/**
 * How deep each edge of the area fades, in pixels, read from the two gradients of the mask that
 * the browser draws it with: `transparent, black <start>, black calc(100% - <end>), transparent`.
 */
function fades(name: string) {
  const style = getComputedStyle(region(name).element());
  const { width, height } = region(name).element().getBoundingClientRect();
  const [down, across] = style.maskImage.split("linear-gradient(").slice(1);
  const read = (gradient: string | undefined, length: number) => {
    const stops = [...(gradient ?? "").matchAll(/rgb\(0, 0, 0\) ([^,]+?)(?:,|\)?$)/g)].map(
      (match) => match[1] ?? "",
    );
    // Laid out, so that `calc` and `min` are lengths.
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.position = "absolute";
    const parent = probe.appendChild(document.createElement("div"));
    parent.style.width = `${length}px`;
    const child = parent.appendChild(document.createElement("div"));
    const lengths = stops.map((stop) => {
      child.style.width = stop;
      return child.getBoundingClientRect().width;
    });
    probe.remove();
    return [Math.round(lengths[0] ?? -1), Math.round(length - (lengths[1] ?? -1))];
  };
  const [top, bottom] = read(down, height);
  const [left, right] = read(across, width);
  return { top, right, bottom, left };
}

const DEEP = 24;
const NONE = { top: 0, right: 0, bottom: 0, left: 0 };

export function describeScrollArea(mount: Mount) {
  describe("ScrollArea", () => {
    // behavior: ScrollArea.fadesOverflow
    test("fades only at an edge with more beyond it, on both axes", async () => {
      await mount("scroll-area");
      await expect.poll(() => fades("Down")).toEqual({ ...NONE, bottom: DEEP });
      const down = region("Down").element();
      down.scrollTop = 200;
      await expect.poll(() => fades("Down")).toEqual({ ...NONE, top: DEEP, bottom: DEEP });
      // The fade grows with the first pixels past the edge instead of appearing at once.
      down.scrollTop = 10;
      await expect.poll(() => fades("Down")).toEqual({ ...NONE, top: 10, bottom: DEEP });
      down.scrollTop = down.scrollHeight;
      await expect.poll(() => fades("Down")).toEqual({ ...NONE, top: DEEP });
      await expect.poll(() => fades("Across")).toEqual({ ...NONE, right: DEEP });
      region("Across").element().scrollLeft = 2000;
      await expect.poll(() => fades("Across")).toEqual({ ...NONE, left: DEEP });
      await expect.poll(() => fades("Both")).toEqual({ ...NONE, right: DEEP, bottom: DEEP });
      region("Both").element().scrollTo(100, 100);
      await expect
        .poll(() => fades("Both"))
        .toEqual({ top: DEEP, right: DEEP, bottom: DEEP, left: DEEP });
      expect(getComputedStyle(region("Plain").element()).maskImage).toBe("none");
    });

    test("content that grows past the edge starts to fade there", async () => {
      await mount("scroll-area");
      await expect.poll(() => fades("Growing")).toEqual(NONE);
      await page.getByRole("button", { name: "Grow" }).click();
      await expect.poll(() => fades("Growing")).toEqual({ ...NONE, bottom: DEEP });
    });

    test("from right to left the start is the right edge", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("scroll-area");
        await expect.poll(() => fades("Across")).toEqual({ ...NONE, left: DEEP });
        region("Across").element().scrollLeft = -2000;
        await expect.poll(() => fades("Across")).toEqual({ ...NONE, right: DEEP });
      } finally {
        document.documentElement.dir = previous;
      }
    });

    test("the keyboard scrolls it", async () => {
      await mount("scroll-area");
      const plain = region("Plain").element() as HTMLElement;
      plain.focus();
      await userEvent.keyboard("{End}");
      await expect.poll(() => plain.scrollTop).toBeGreaterThan(100);
    });
  });
}
