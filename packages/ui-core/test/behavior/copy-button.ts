import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCopyButton(mount: Mount) {
  describe("CopyButton", () => {
    test("copies value, updates button label, and invokes onCopy", async () => {
      await mount("copy-button");
      await page.getByRole("button", { name: "Copy token" }).click();
      await expect.element(page.getByRole("button", { name: "Token copied" })).toBeVisible();
      await expect.element(page.getByText("Copied: xds-token-123")).toBeVisible();
    });
  });
}
