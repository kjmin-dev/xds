import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCalendar(mount: Mount) {
  describe("Calendar", () => {
    test("shows the chosen month inline and updates value on day selection", async () => {
      await mount("calendar");
      await expect.element(page.getByText("March 2026")).toBeVisible();
      await expect.element(page.getByText("Chosen: 2026-03-10")).toBeVisible();
      const day15 = page.getByRole("button", { name: /March 15, 2026/ });
      await day15.click();
      await expect.element(page.getByText("Chosen: 2026-03-15")).toBeVisible();
    });
  });
}
