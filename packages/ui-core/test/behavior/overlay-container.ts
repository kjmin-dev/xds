import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { selectField } from "./helpers.ts";

export function describeOverlayContainer(mount: Mount) {
  describe("OverlayContainer", () => {
    const inStage = (overlay: Locator) =>
      document.getElementById("stage")?.contains(overlay.element()) ?? false;

    test("overlays are drawn in its element, and work there as in the body", async () => {
      await mount("overlay-container");
      await page.getByRole("button", { name: "Actions" }).click();
      const menu = page.getByRole("menu", { name: "Actions" });
      await expect.element(menu).toBeVisible();
      expect(inStage(menu)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(menu).not.toBeInTheDocument();

      await selectField("Plan").click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      expect(inStage(list)).toBe(true);
      await page.getByRole("option", { name: "Team" }).click();
      await expect.element(selectField("Plan")).toHaveTextContent("Team");
    });

    test("one with no element yet leaves the overlays to the one around it", async () => {
      await mount("overlay-container");
      const ask = page.getByRole("button", { name: "Ask" });
      // By the keyboard: a click focuses no button in WebKit on a Mac.
      ask.element().focus();
      await userEvent.keyboard("{Enter}");
      const dialog = page.getByRole("dialog", { name: "Sure?" });
      await expect.element(dialog).toBeVisible();
      expect(inStage(dialog)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(ask).toHaveFocus();
    });

    test("in a native modal dialog, which hides the body's overlays, they can be pressed", async () => {
      await mount("overlay-container");
      const stage = document.getElementById("stage");
      const modal = document.createElement("dialog");
      stage?.replaceWith(modal);
      if (stage) modal.append(stage);
      modal.showModal();
      try {
        await page.getByRole("button", { name: "Actions" }).click();
        await page.getByRole("menuitem", { name: "Copy" }).click();
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      } finally {
        modal.close();
        if (stage) modal.replaceWith(stage);
      }
    });

    test("without one they are drawn in the body", async () => {
      await mount("overlay-container");
      page.getByRole("button", { name: "Outside" }).element().focus();
      await userEvent.keyboard("{Shift}");
      await page.getByRole("button", { name: "Outside" }).hover();
      const tooltip = page.getByRole("tooltip", { name: "On the page" });
      await expect.element(tooltip, { timeout: 3000 }).toBeVisible();
      expect(inStage(tooltip)).toBe(false);
    });
  });
}
