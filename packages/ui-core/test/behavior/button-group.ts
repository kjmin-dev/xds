import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeButtonGroup(mount: Mount) {
  describe("ButtonGroup", () => {
    test("renders a labelled group containing attached buttons", async () => {
      await mount("button-group");
      const group = page.getByRole("group", { name: "View range" });
      await expect.element(group).toBeVisible();
      await expect.element(group.getByRole("button", { name: "Day" })).toBeVisible();
      await expect.element(group.getByRole("button", { name: "Week" })).toBeVisible();
    });
  });
}
