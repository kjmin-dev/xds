import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeStatusDot(mount: Mount) {
  describe("StatusDot", () => {
    test("renders status dot with visible label", async () => {
      await mount("status-dot");
      await expect.element(page.getByText("Online")).toBeVisible();
      await expect.element(page.getByText("Outage")).toBeVisible();
    });
  });
}
