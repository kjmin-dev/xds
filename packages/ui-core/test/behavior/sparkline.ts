import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeSparkline(mount: Mount) {
  describe("Sparkline", () => {
    test("exposes labelled img role for line and bar variants", async () => {
      await mount("sparkline");
      await expect.element(page.getByRole("img", { name: "Weekly signups" })).toBeVisible();
      await expect.element(page.getByRole("img", { name: "Weekly bars" })).toBeVisible();
    });
  });
}
