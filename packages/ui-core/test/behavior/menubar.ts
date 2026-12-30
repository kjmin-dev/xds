import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { isFocused, tab, wait } from "./helpers.ts";

const name = (label: string) => page.getByRole("menuitem", { name: label, exact: true });
const menu = (label: string) => page.getByRole("menu", { name: label });
// The name of an item ends with its shortcut.
const item = (label: string) =>
  page.getByRole("menu").getByRole("menuitem", { name: new RegExp(`^${label}`) });
const chosen = () => page.getByRole("status", { name: "Chosen" });

const on = async (label: string) =>
  await expect.poll(() => isFocused(item(label)), { message: label }).toBe(true);

export function describeMenubar(mount: Mount) {
  describe("Menubar", () => {
    // behavior: Menubar.movesWithinMenu
    test("the keys and typing reach every enabled item, and Enter chooses it", async () => {
      await mount("menubar");
      (name("File").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(menu("File")).toBeVisible();
      await expect.element(name("File")).toHaveAttribute("aria-expanded", "true");
      // The first item is disabled.
      await on("New");
      await userEvent.keyboard("{ArrowDown}");
      await on("Save");
      // Past a disabled one.
      await userEvent.keyboard("{ArrowDown}");
      await on("Delete");
      await userEvent.keyboard("{Home}");
      await on("New");
      await userEvent.keyboard("{ArrowUp}");
      await on("Delete");
      await userEvent.keyboard("{Home}{End}");
      await on("Delete");
      await userEvent.keyboard("s");
      await on("Save");
      await expect.element(item("Archive")).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await expect.element(chosen()).toHaveTextContent("save");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    });

    test("Enter and Space open a menu on its first item", async () => {
      await mount("menubar");
      for (const key of ["{Enter}", " "]) {
        (name("Edit").element() as HTMLElement).focus();
        await userEvent.keyboard(key);
        await on("Copy");
        await userEvent.keyboard("{Escape}");
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      }
    });

    // behavior: Menubar.movesAcrossMenus
    test("Left and Right cross the names, and from an open menu open the neighboring one", async () => {
      await mount("menubar");
      (page.getByRole("button", { name: "Before" }).element() as HTMLElement).focus();
      await tab();
      await expect.element(name("File")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(name("Edit")).toHaveFocus();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
      await expect.element(name("View")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await on("Zoom");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("File")).toBeVisible();
      await on("New");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("Edit")).toBeVisible();
      await on("Copy");
      await userEvent.keyboard("{ArrowDown}");
      await on("Paste");
      await userEvent.keyboard("{ArrowLeft}");
      await on("New");
      await userEvent.keyboard("{Escape}");
      await expect.element(name("File")).toHaveFocus();
      // The bar is one stop, at the name focused last.
      await tab();
      await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
      await tab({ shift: true });
      await expect.element(name("File")).toHaveFocus();
    });

    test("the keys are mirrored from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("menubar");
        (name("File").element() as HTMLElement).focus();
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(name("Edit")).toHaveFocus();
        await userEvent.keyboard("{ArrowDown}");
        await on("Copy");
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(menu("View")).toBeVisible();
      } finally {
        document.documentElement.dir = previous;
      }
    });

    // behavior: Menubar.returnsFocus
    test("Escape and a choice give the focus back to the name, and a press outside closes it", async () => {
      await mount("menubar");
      (name("Edit").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowDown}");
      await on("Copy");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(name("Edit")).toHaveFocus();
      await expect.element(name("Edit")).toHaveAttribute("aria-expanded", "false");
      await userEvent.keyboard("{ArrowDown}");
      await on("Copy");
      await userEvent.keyboard("{Enter}");
      await expect.element(chosen()).toHaveTextContent("copy");
      await expect.element(name("Edit")).toHaveFocus();
      await name("File").click();
      await expect.element(menu("File")).toBeVisible();
      await page.getByText("Outside").click();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    });

    test("the pointer opens the menu under it, beside its name and over the page", async () => {
      await mount("menubar");
      const after = page.getByRole("button", { name: "After" }).element();
      const { top } = after.getBoundingClientRect();
      await name("File").click();
      await expect.element(menu("File")).toBeVisible();
      await name("Edit").hover();
      await expect.element(menu("Edit")).toBeVisible();
      expect(page.getByRole("menu").elements()).toHaveLength(1);
      await expect
        .poll(() =>
          Math.abs(
            menu("Edit").element().getBoundingClientRect().left -
              name("Edit").element().getBoundingClientRect().left,
          ),
        )
        .toBeLessThan(2);
      const list = menu("Edit").element().getBoundingClientRect();
      expect(list.top).toBeGreaterThan(name("Edit").element().getBoundingClientRect().bottom);
      // It is drawn over the page and moves nothing in it.
      expect(after.getBoundingClientRect().top).toBe(top);
      await item("Paste").click();
      await expect.element(chosen()).toHaveTextContent("paste");
      await expect.element(name("Edit")).toHaveFocus();
      await name("Edit").click();
      await expect.element(menu("Edit")).toBeVisible();
      await name("Edit").click();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    });

    // behavior: Menubar.opensSubmenus
    test("the keys open a row's submenu, close it, and go on to the next menu from inside it", async () => {
      await mount("menubarSubmenus");
      (name("Edit").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowDown}");
      await on("Copy");
      // The first item of the next menu is one that opens a submenu.
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("File")).toBeVisible();
      await on("Open recent");
      await expect.element(item("Open recent")).toHaveAttribute("aria-expanded", "false");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("Open recent")).toBeVisible();
      await on("Weekly report");
      await expect.element(item("Open recent")).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(menu("Open recent")).not.toBeInTheDocument();
      await on("Open recent");
      await expect.element(menu("File")).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await on("Weekly report");
      await userEvent.keyboard("{ArrowDown}{ArrowRight}");
      await on("Plan");
      await userEvent.keyboard("{Escape}");
      await on("Older");
      await userEvent.keyboard(" ");
      await on("Plan");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("Edit")).toBeVisible();
      await on("Copy");
      expect(page.getByRole("menu").elements()).toHaveLength(1);
      await userEvent.keyboard("{ArrowLeft}");
      await on("Open recent");
      // Past a disabled one, to a row with nothing to open, and from there to the menu before.
      await userEvent.keyboard("{ArrowDown}");
      await on("Save");
      await userEvent.keyboard("{ArrowLeft}");
      await on("Copy");
      await userEvent.keyboard("{Escape}");
      await expect.element(name("Edit")).toHaveFocus();
    });

    // behavior: Menubar.choosesInSubmenu
    test("onSelect gets the id chosen in a submenu, and the focus goes back to the name", async () => {
      await mount("menubarSubmenus");
      (name("File").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowDown}");
      await on("Open recent");
      await userEvent.keyboard("{ArrowRight}");
      await on("Weekly report");
      await userEvent.keyboard("{End}{ArrowRight}");
      await on("Plan");
      await userEvent.keyboard("{Enter}");
      await expect.element(chosen()).toHaveTextContent("plan");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(name("File")).toHaveFocus();
    });

    test("the pointer opens a submenu, and leaves it for another menu of the bar", async () => {
      await mount("menubarSubmenus");
      await name("File").click();
      await item("Open recent").hover();
      await expect.element(menu("Open recent")).toBeVisible();
      await item("Weekly report").hover();
      await expect.element(item("Weekly report")).toHaveAttribute("data-highlighted");
      await name("Edit").hover();
      await expect.element(menu("Edit")).toBeVisible();
      await expect.element(menu("Open recent")).not.toBeInTheDocument();
      await name("File").hover();
      await item("Open recent").click();
      await item("Weekly report").click();
      await expect.element(chosen()).toHaveTextContent("report");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await name("File").click();
      await item("Open recent").click();
      await expect.element(menu("Open recent")).toBeVisible();
      await page.getByText("Outside").click();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    });

    test("a submenu's keys are mirrored from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("menubarSubmenus");
        (name("File").element() as HTMLElement).focus();
        await userEvent.keyboard("{ArrowDown}");
        await on("Open recent");
        await userEvent.keyboard("{ArrowLeft}");
        await on("Weekly report");
        await wait(300);
        const row = item("Open recent").element().getBoundingClientRect();
        expect(menu("Open recent").element().getBoundingClientRect().right).toBeLessThan(
          row.left + 8,
        );
        await userEvent.keyboard("{ArrowRight}");
        await on("Open recent");
        await userEvent.keyboard("{ArrowLeft}");
        await on("Weekly report");
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(menu("Edit")).toBeVisible();
        await on("Copy");
      } finally {
        document.documentElement.dir = previous;
      }
    });
  });
}
