import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";
export function describeSplitter(mount: Mount) {
  describe("Splitter", () => {
    test("exposes a focusable separator and respects panel limits during keyboard resize", async () => {
      await mount("splitter");
      const handle = page.getByRole("separator", { name: "Resize pane" });
      await expect.element(handle).toHaveAttribute("aria-orientation", "vertical");
      await tab();
      await expect.element(handle).toHaveFocus();
      await expect.element(handle).toHaveAttribute("aria-valuenow", "40");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(handle).toHaveAttribute("aria-valuenow", "41");
      await userEvent.keyboard("{End}");
      await expect.element(handle).toHaveAttribute("aria-valuenow", "70");
      await userEvent.keyboard("{Home}");
      await expect.element(handle).toHaveAttribute("aria-valuenow", "20");
    });
  });
}
