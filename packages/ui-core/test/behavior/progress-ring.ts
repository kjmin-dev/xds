import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeProgressRing(mount: Mount) {
  describe("ProgressRing", () => {
    test("exposes progressbar role, clamped percentage, and updates cleanly", async () => {
      await mount("progress-ring");
      const upload = page.getByRole("progressbar", { name: "Upload progress" });
      await expect.element(upload).toHaveAttribute("aria-valuenow", "45");
      await expect.element(upload).toHaveAttribute("aria-valuemin", "0");
      await expect.element(upload).toHaveAttribute("aria-valuemax", "100");
      await expect.element(upload).toHaveAttribute("aria-valuetext", "45%");

      const clamped = page.getByRole("progressbar", { name: "Clamped over" });
      await expect.element(clamped).toHaveAttribute("aria-valuenow", "100");

      const defaulted = page.getByRole("progressbar", { name: "Defaulted ring" });
      expect(defaulted.element().closest(".acme-progress-ring")?.getAttribute("data-size")).toBe(
        "lg",
      );

      await page.getByRole("button", { name: "Advance" }).click();
      await expect.element(upload).toHaveAttribute("aria-valuenow", "90");
      await expect.element(upload).toHaveAttribute("aria-valuetext", "90%");
    });
  });
}
