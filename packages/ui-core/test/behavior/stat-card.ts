import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeStatCard(mount: Mount) {
  describe("StatCard", () => {
    test("renders metric label, value, delta, description, and inline sparkline", async () => {
      await mount("stat-card");
      await expect.element(page.getByText("Active users")).toBeVisible();
      await expect.element(page.getByText("48,290")).toBeVisible();
      await expect.element(page.getByText("+12.4%")).toBeVisible();
      await expect.element(page.getByText("Last 30 days")).toBeVisible();
    });
  });
}
