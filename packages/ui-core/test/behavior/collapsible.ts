import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCollapsible(mount: Mount) {
  describe("Collapsible", () => {
    test("toggles disclosure region and respects disabled", async () => {
      await mount("collapsible");
      const trigger = page.getByRole("button", { name: "Details" });
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("Hidden details body")).toBeVisible();
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");

      const locked = page.getByRole("button", { name: "Locked" });
      await expect.element(locked).toBeDisabled();
    });
  });
}
