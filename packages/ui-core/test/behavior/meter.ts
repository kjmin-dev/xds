import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeMeter(mount: Mount) {
  describe("Meter", () => {
    test("exposes role=meter with range bounds and value readout", async () => {
      await mount("meter");
      const meter = page.getByRole("meter", { name: "Storage used" });
      await expect.element(meter).toBeVisible();
      await expect.element(meter).toHaveAttribute("aria-valuenow", "72");
      await expect.element(meter).toHaveAttribute("aria-valuemin", "0");
      await expect.element(meter).toHaveAttribute("aria-valuemax", "100");
      await expect.element(page.getByText("72%")).toBeVisible();
    });
  });
}
