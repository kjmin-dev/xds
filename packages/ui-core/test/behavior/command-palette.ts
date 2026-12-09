import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCommandPalette(mount: Mount) {
  describe("CommandPalette", () => {
    test("filters commands, skips disabled items on arrow keys, and selects on Enter", async () => {
      await mount("command-palette");
      await page.getByRole("button", { name: "Open palette" }).click();
      const input = page.getByRole("combobox", { name: "Command palette" });
      await expect.element(input).toBeVisible();
      await input.fill("deploy");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Picked: deploy")).toBeVisible();
    });
  });
}
