import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCopyButton(mount: Mount) {
  describe("CopyButton", () => {
    test("copies value, updates button label, and invokes onCopy", async () => {
      // behavior: CopyButton.confirmsCopy
      await mount("copy-button");
      const icon = () => page.getByRole("button").element().querySelector("svg")?.innerHTML;
      const before = icon();
      await page.getByRole("button", { name: "Copy token" }).click();
      await expect.element(page.getByRole("button", { name: "Token copied" })).toBeVisible();
      expect(icon()).not.toBe(before);
      await expect.element(page.getByText("Copied: xds-token-123")).toBeVisible();
      // For as long as `copiedDuration` says.
      await expect.element(page.getByRole("button", { name: "Copy token" })).toBeVisible();
      expect(icon()).toBe(before);
    });
  });
}
