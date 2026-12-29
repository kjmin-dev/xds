import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

/** What each line says, its numbers and its sign included. */
const lines = (region: Element, line: string) =>
  [...region.querySelectorAll(line)].map((each) =>
    [...each.querySelectorAll("span")].map((part) => part.textContent?.trim()).join("|"),
  );

export function describeDiffView(mount: Mount) {
  describe("DiffView", () => {
    test("numbers the lines of both files, and marks a change with its sign", async () => {
      await mount("diff-view");
      const unified = page.getByRole("region", { name: "One column" });
      await expect.element(unified).toBeVisible();
      expect(lines(unified.element(), ".acme-diff-view__line")).toEqual([
        "41|51||const a = 1;",
        "42||-|const b = 2;",
        "|52|+|const b = 3;",
      ]);
      const split = page.getByRole("region", { name: "Side by side" });
      expect(lines(split.element(), ".acme-diff-view__split-row")).toEqual([
        "41||const a = 1;|51||const a = 1;",
        "42|-|const b = 2;|52|+|const b = 3;",
      ]);
    });

    // behavior: DiffView.scrollsTogether
    test("lines longer than their room scroll together", async () => {
      await mount("diff-view");
      const name = "Wide, one column";
      const region = page.getByRole("region", { name });
      await expect.element(region).toBeVisible();
      const body = region.element().querySelector<HTMLElement>(".acme-diff-view__body");
      if (!body) throw new Error("no lines");
      const cells = [...body.querySelectorAll<HTMLElement>(".acme-diff-view__line")];
      expect(body.scrollWidth).toBeGreaterThan(body.clientWidth);
      for (const cell of cells) expect(cell.scrollWidth).toBe(cell.clientWidth);
      // Every line is as wide as the longest, and so is its color.
      expect(new Set(cells.map((cell) => cell.getBoundingClientRect().width)).size).toBe(1);
      // The keyboard reaches what scrolls, and a diff that fits is no stop on the way.
      await expect.element(body).toHaveAttribute("tabindex", "0");
      expect(page.getByRole("group", { name }).element()).toBe(body);
      const fits = page.getByRole("region", { name: "One column" }).element();
      expect(fits.querySelector("[tabindex]")).toBeNull();
    });

    // behavior: DiffView.splitPairsChanges
    test("each side has half of the width, and pairs what changed", async () => {
      await mount("diff-view");
      const wide = page.getByRole("region", { name: "Wide, side by side" });
      await expect.element(wide).toBeVisible();
      const body = wide.element().querySelector<HTMLElement>(".acme-diff-view__body");
      const cells = [...wide.element().querySelectorAll(".acme-diff-view__split-cell")];
      expect(body?.scrollWidth).toBe(body?.clientWidth);
      expect(body?.hasAttribute("tabindex")).toBe(false);
      const [, , removed, added] = cells.map((cell) => cell.getBoundingClientRect());
      if (!removed || !added) throw new Error("no change");
      expect(Math.abs(removed.width - added.width)).toBeLessThanOrEqual(1);
      // The long line wraps, and the short one beside it is as high.
      expect(added.height).toBeGreaterThan(30);
      expect([removed.top, removed.height]).toEqual([added.top, added.height]);
      const mixed = page.getByRole("region", { name: "Uneven" }).element();
      expect(lines(mixed, ".acme-diff-view__split-row")).toEqual([
        "|-|a||+|c",
        "|-|b|||",
        "||d|||d",
        "||||+|e",
        "|-|f|||",
      ]);
    });

    // behavior: DiffView.drawsUnknownTypes
    test("a line of a type it does not know is drawn as one that did not change", async () => {
      await mount("diff-view");
      const types = (region: Element, part: string) =>
        [...region.querySelectorAll(part)].map((each) => each.getAttribute("data-type"));
      const unified = page.getByRole("region", { name: "Unknown, one column" });
      await expect.element(unified).toBeVisible();
      expect(lines(unified.element(), ".acme-diff-view__line")).toEqual(["1|1||same", "2||-|old"]);
      expect(types(unified.element(), ".acme-diff-view__line")).toEqual(["context", "removed"]);
      const split = page.getByRole("region", { name: "Unknown, side by side" }).element();
      expect(lines(split, ".acme-diff-view__split-row")).toEqual(["1||same|1||same", "2|-|old|||"]);
      expect(types(split, ".acme-diff-view__split-cell")).toEqual([
        "context",
        "context",
        "removed",
        "empty",
      ]);
    });
  });
}
