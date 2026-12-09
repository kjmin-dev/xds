import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeTagInput(mount: Mount) {
  describe("TagInput", () => {
    test("adds tags on Enter and removes the last tag on Backspace", async () => {
      await mount("tag-input");
      const input = page.getByRole("textbox", { name: "Tags" });
      await expect.element(page.getByText("Count: 1")).toBeVisible();
      await input.fill("delta");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Count: 2")).toBeVisible();
      await userEvent.keyboard("{Backspace}");
      await expect.element(page.getByText("Count: 1")).toBeVisible();
    });
  });
}
