import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { changesBehind, isFocused, tab, wait } from "./helpers.ts";

export function describeMenu(mount: Mount) {
  describe("Menu", () => {
    test("a context region opens on a secondary click and the keyboard menu shortcut", async () => {
      await mount("menu");
      const region = page.getByRole("group", { name: "File actions" });
      await region.click();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await region.click({ button: "right" });
      await expect.element(page.getByRole("menu", { name: "File actions" })).toBeVisible();
      await expect.element(page.getByText("Ctrl+C")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(region).toHaveFocus();
      await userEvent.keyboard("{Shift>}{F10}{/Shift}");
      await page.getByRole("menuitem", { name: /Copy/ }).click();
      await expect.element(page.getByText("Chose Copy.")).toBeVisible();
    });

    test("the trigger opens the menu and reports that it is open", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      await expect.element(trigger).toBeVisible();
      // `true` and `menu` both say that the control opens a menu.
      expect(trigger.element().getAttribute("aria-haspopup")).toMatch(/^(true|menu)$/);
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      const button = trigger.element();
      await trigger.click();
      // Named by the Menu's `label`, not by its trigger.
      const menu = page.getByRole("menu", { name: "Report actions" });
      await expect.element(menu).toBeVisible();
      await expect.element(button).toHaveAttribute("aria-expanded", "true");
      await expect
        .element(menu.getByRole("menuitem", { name: "Share" }))
        .toHaveAttribute("aria-disabled", "true");
    });

    test("moving the highlight changes nothing on the page behind the menu", async () => {
      await mount("menu");
      await page.getByRole("button", { name: "Actions" }).click();
      const menu = page.getByRole("menu", { name: "Report actions" });
      await expect.element(menu).toBeVisible();
      // Once the page behind the menu is hidden, a frame after it opens.
      await wait(100);
      const changes = await changesBehind(menu.element(), async () => {
        for (const name of ["Rename", "Duplicate", "Delete"]) {
          await userEvent.keyboard("{ArrowDown}");
          await expect.poll(() => isFocused(menu.getByRole("menuitem", { name }))).toBe(true);
        }
      });
      expect(changes).toEqual([]);
    });

    test("the pointer moves the highlight from item to item, and a press chooses", async () => {
      await mount("menu");
      await page.getByRole("button", { name: "Actions" }).click();
      const item = (name: string) => page.getByRole("menuitem", { name });
      // Each item is drawn again only when it changes, so each handler here comes from an
      // earlier draw than the last: it must still do what a new one would.
      for (const name of ["Rename", "Duplicate", "Rename", "Delete"]) {
        await item(name).hover();
        await expect.element(item(name)).toHaveAttribute("data-highlighted");
      }
      await expect.element(item("Rename")).not.toHaveAttribute("data-highlighted");
      await item("Duplicate").click();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(page.getByText("Chose Duplicate.")).toBeVisible();
    });

    test("the arrow keys pass over a disabled item, and Escape returns focus", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      const item = (name: string) => page.getByRole("menuitem", { name });
      await tab();
      await expect.element(trigger).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => isFocused(item("Rename"))).toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(item("Duplicate"))).toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(item("Delete"))).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
    });

    test("choosing an item runs it, closes the menu and returns focus", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      await trigger.click();
      await page.getByRole("menuitem", { name: "Duplicate" }).click();
      await expect.element(page.getByText("Chose Duplicate.")).toBeVisible();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
    });
  });
}
