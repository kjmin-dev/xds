import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeChart(mount: Mount) {
  describe("Chart", () => {
    test("renders accessible figure and legend for cartesian and donut variants", async () => {
      await mount("chart");
      await expect.element(page.getByRole("figure", { name: "Revenue trend" })).toBeVisible();
      await expect.element(page.getByRole("figure", { name: "Platform share" })).toBeVisible();
      await expect.element(page.getByText("Revenue")).toBeVisible();
      await expect.element(page.getByText("Web")).toBeVisible();
    });
  });
}
