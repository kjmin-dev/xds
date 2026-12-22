import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeBarList(mount: Mount) {
  describe("BarList", () => {
    test("renders sorted rows with formatted values and calls onSelect on press", async () => {
      await mount("bar-list");
      await expect.element(page.getByRole("list", { name: "Traffic sources" })).toBeVisible();
      await expect.element(page.getByText("300 visits")).toBeVisible();
      await page.getByRole("button", { name: /Direct/ }).click();
      await expect.element(page.getByRole("status")).toHaveTextContent("direct");
    });
  });
}
