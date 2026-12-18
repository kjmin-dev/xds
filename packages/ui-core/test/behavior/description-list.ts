import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeDescriptionList(mount: Mount) {
  describe("DescriptionList", () => {
    test("renders semantic term and description pairs", async () => {
      await mount("description-list");
      await expect.element(page.getByText("Owner")).toBeVisible();
      await expect.element(page.getByText("Grace Hopper")).toBeVisible();
      await expect.element(page.getByText("us-west-2")).toBeVisible();
    });
  });
}
