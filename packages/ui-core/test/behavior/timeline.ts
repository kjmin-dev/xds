import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeTimeline(mount: Mount) {
  describe("Timeline", () => {
    test("renders an ordered list of timeline events", async () => {
      await mount("timeline");
      await expect.element(page.getByRole("list")).toBeVisible();
      await expect.element(page.getByText("Production deploy")).toBeVisible();
      await expect.element(page.getByText("Completed in 42s")).toBeVisible();
      await expect.element(page.getByText("2m ago")).toBeVisible();
      await expect.element(page.getByText("Checks passed")).toBeVisible();
    });
  });
}
