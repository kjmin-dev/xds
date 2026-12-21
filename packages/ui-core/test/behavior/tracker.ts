import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeTracker(mount: Mount) {
  describe("Tracker", () => {
    test("renders labelled group with segment titles", async () => {
      await mount("tracker");
      await expect.element(page.getByRole("group", { name: "Service uptime" })).toBeVisible();
      await expect.element(page.getByTitle("Operational")).toBeVisible();
      await expect.element(page.getByTitle("Outage")).toBeVisible();
    });
  });
}
