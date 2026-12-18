import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeInputGroup(mount: Mount) {
  describe("InputGroup", () => {
    test("renders leading and trailing addons around an editable field", async () => {
      await mount("input-group");
      await expect.element(page.getByText("https://")).toBeVisible();
      await expect.element(page.getByText(".acme.dev")).toBeVisible();
      const input = page.getByRole("textbox", { name: "Subdomain" });
      await expect.element(input).toHaveValue("docs");
      await input.fill("api");
      await expect.element(input).toHaveValue("api");
    });
  });
}
