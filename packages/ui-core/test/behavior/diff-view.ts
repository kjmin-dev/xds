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
