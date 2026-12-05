import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, tab, selectField } from "./helpers.ts";
export function describeDrawer(mount: Mount) {
  describe("Drawer", () => {
    test("traps focus and restores it after its labelled close action", async () => {
      await mount("drawer");
      const opener = page.getByRole("button", { name: "Open details", exact: true });
      await opener.click();
      const panel = page.getByRole("dialog", { name: "Project details" });
      await expect.element(panel).toHaveAttribute("aria-modal", "true");
      await expect.poll(() => holdsFocus(panel)).toBe(true);
      for (let index = 0; index < 7; index++) {
        await tab();
        await expect.poll(() => holdsFocus(panel)).toBe(true);
      }
      await panel.getByRole("button", { name: "Close", exact: true }).click();
      await expect.element(panel).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });
    test("Escape closes the inner select before the panel", async () => {
      await mount("drawer");
      await page.getByRole("button", { name: "Open details", exact: true }).click();
      const panel = page.getByRole("dialog", { name: "Project details" });
      await selectField("Visibility").click();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(panel).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(panel).not.toBeInTheDocument();
    });
    test("logical start follows the document's right-to-left direction", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("drawer");
        await page.getByRole("button", { name: "Open from start" }).click();
        const panel = page.getByRole("dialog", { name: "Project details" });
        await expect.element(panel).toBeVisible();
        await expect
          .poll(() =>
            Math.abs(
              panel.element().getBoundingClientRect().right - document.documentElement.clientWidth,
            ),
          )
          .toBeLessThan(2);
        await userEvent.keyboard("{Escape}");
        await page.getByRole("button", { name: "Open details", exact: true }).click();
        await expect
          .poll(() => Math.abs(panel.element().getBoundingClientRect().left))
          .toBeLessThan(2);
      } finally {
        document.documentElement.dir = previous;
      }
    });

    test("logical side is exposed and a locked drawer requires its action", async () => {
      await mount("drawer");
      await page.getByRole("button", { name: "Open from start" }).click();
      const panel = page.getByRole("dialog", { name: "Project details" });
      await expect.element(panel).toHaveAttribute("data-side", "start");
      await userEvent.keyboard("{Escape}");
      await page.getByRole("button", { name: "Open locked" }).click();
      await userEvent.keyboard("{Escape}");
      await expect.element(panel).toBeVisible();
      expect(panel.element().querySelector('[aria-label="Close"]')).toBeNull();
      await panel.getByRole("button", { name: "Done" }).click();
      await expect.element(panel).not.toBeInTheDocument();
    });
  });
}
