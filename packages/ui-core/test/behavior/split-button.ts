import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeSplitButton(mount: Mount) {
  describe("SplitButton", () => {
    test("triggers primary action and selects secondary menu items", async () => {
      await mount("split-button");
      await page.getByRole("button", { name: "Publish" }).click();
      await expect.element(page.getByText("Last: pressed:publish")).toBeVisible();
      await page.getByRole("button", { name: "More actions" }).click();
      await page.getByRole("menuitem", { name: "Save as draft" }).click();
      await expect.element(page.getByText("Last: selected:draft")).toBeVisible();
    });
  });
}
