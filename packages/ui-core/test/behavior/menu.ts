import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import {
  changesBehind,
  hiddenFromAssistiveTechnology,
  holdsFocus,
  isFocused,
  movePointer,
  SEARCH_OVER,
  tab,
  takesPress,
  wait,
} from "./helpers.ts";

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

    test("the Menu key opens it, and the browser's own menu stays shut until the key is up", async () => {
      await mount("menu");
      const region = page.getByRole("group", { name: "File actions" });
      const menu = page.getByRole("menu", { name: "File actions" });
      region.element().focus();
      const down = new Promise<Event>((resolve) =>
        region.element().addEventListener("keydown", resolve, { once: true }),
      );
      await userEvent.keyboard("{ContextMenu>}");
      expect((await down).defaultPrevented).toBe(true);
      await expect.element(menu).toBeVisible();
      // Chromium on Windows asks for its own menu as the key comes up, on what has the focus by
      // then, unless the release is handled.
      const asked = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      menu.element().dispatchEvent(asked);
      expect(asked.defaultPrevented).toBe(true);
      const up = new Promise<KeyboardEvent>((resolve) =>
        document.addEventListener("keyup", resolve, { once: true }),
      );
      await userEvent.keyboard("{/ContextMenu}");
      expect((await up).defaultPrevented).toBe(true);
      await expect.element(menu).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(menu).not.toBeInTheDocument();
      // Only for that key press: a request anywhere else is the page's again.
      await wait(50);
      const later = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
      document.body.dispatchEvent(later);
      expect(later.defaultPrevented).toBe(false);
      await region.click({ button: "right" });
      await expect.element(menu).toBeVisible();
    });

    test("a context region is as wide as what it holds, with the focus ring of the tokens", async () => {
      await mount("menu");
      const region = page.getByRole("group", { name: "File actions" }).element() as HTMLElement;
      expect(region.classList.contains("acme-menu__region")).toBe(true);
      const block = document.body.appendChild(document.createElement("div"));
      block.append(region.cloneNode(true));
      const copy = block.firstElementChild as HTMLElement;
      expect(copy.getBoundingClientRect().width).toBeLessThan(block.getBoundingClientRect().width);
      block.remove();
      const ring = document.body.appendChild(document.createElement("div"));
      ring.style.outline = "var(--acme-focus-width) solid var(--acme-color-border-focus)";
      const expected = getComputedStyle(ring);
      const [width, color] = [expected.outlineWidth, expected.outlineColor];
      ring.remove();
      await tab();
      await tab();
      await expect.element(page.getByRole("group", { name: "File actions" })).toHaveFocus();
      const drawn = getComputedStyle(region);
      expect([drawn.outlineStyle, drawn.outlineWidth, drawn.outlineColor]).toEqual([
        "solid",
        width,
        color,
      ]);
    });

    test("a mouse selects a context region's text, and a long press does not", async () => {
      await mount("menu");
      const region = page.getByRole("group", { name: "File actions" }).element();
      const press = (pointerType: string) => {
        const init = { bubbles: true, pointerType, pointerId: 7, button: 0 };
        region.dispatchEvent(new PointerEvent("pointerdown", init));
        region.dispatchEvent(new PointerEvent("pointerup", init));
        return getComputedStyle(region).userSelect;
      };
      expect(getComputedStyle(region).userSelect).not.toBe("none");
      expect(press("touch")).toBe("none");
      expect(press("mouse")).not.toBe("none");
    });

    // How far the edge of the menu that the keyboard opens is from the same edge of its
    // region, once the menu is placed, with the region's width. The region is hidden from
    // assistive technology while its menu is open, so it is found before.
    async function keyboardMenuEdge(edge: "left" | "right") {
      await mount("menu");
      const region = page.getByRole("group", { name: "File actions" }).element() as HTMLElement;
      const menu = page.getByRole("menu", { name: "File actions" });
      region.focus();
      await userEvent.keyboard("{Shift>}{F10}{/Shift}");
      await expect.element(menu).toBeVisible();
      // Within the few pixels the placement sets a menu off from the point it hangs from; the
      // region is far wider than that.
      const distance = () =>
        Math.abs(
          menu.element().getBoundingClientRect()[edge] - region.getBoundingClientRect()[edge],
        );
      // Placed a frame after it opens, at the corner of the page until then.
      await wait(100);
      return { distance: distance(), width: region.getBoundingClientRect().width };
    }

    test("the keyboard's menu hangs from the region's start edge", async () => {
      const { distance, width } = await keyboardMenuEdge("left");
      expect(distance).toBeLessThan(6);
      expect(width).toBeGreaterThan(100);
    });

    test("the keyboard's menu hangs from the region's start edge from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        const { distance, width } = await keyboardMenuEdge("right");
        expect(distance).toBeLessThan(6);
        expect(width).toBeGreaterThan(100);
      } finally {
        document.documentElement.dir = previous;
      }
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

    test("Space chooses what typing found once the search is over", async () => {
      await mount("menu");
      await page.getByRole("button", { name: "Actions" }).click();
      const found = page.getByRole("menuitem", { name: "Duplicate" });
      await expect.poll(() => holdsFocus(page.getByRole("menu"))).toBe(true);
      await userEvent.keyboard("du");
      await expect.poll(() => isFocused(found)).toBe(true);
      await wait(SEARCH_OVER);
      await userEvent.keyboard(" ");
      await expect.element(page.getByText("Chose Duplicate.")).toBeVisible();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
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

    describe("with submenus", () => {
      // Room for a submenu beside its row on both sides of the page.
      const { innerWidth: width, innerHeight: height } = globalThis;
      beforeEach(() => page.viewport(1024, 768));
      afterEach(() => page.viewport(width, height));

      const trigger = () => page.getByRole("button", { name: "Actions" });
      const menu = (name: string) => page.getByRole("menu", { name, exact: true });
      const item = (name: string) => page.getByRole("menuitem", { name, exact: true });
      const chosen = () => page.getByRole("status", { name: "Chosen", includeHidden: true });
      const on = async (name: string) =>
        await expect.poll(() => isFocused(item(name)), { message: name }).toBe(true);
      const gone = async (name: string) => await expect.element(menu(name)).not.toBeInTheDocument();

      // behavior: Menu.opensSubmenus
      test("the key that points there, Enter and Space open the row's menu on its first item", async () => {
        await mount("menuSubmenus");
        (trigger().element() as HTMLElement).focus();
        await userEvent.keyboard("{Enter}");
        await on("Rename");
        const row = item("Share");
        expect(row.element().getAttribute("aria-haspopup")).toMatch(/^(true|menu)$/);
        await expect.element(row).toHaveAttribute("aria-expanded", "false");
        await userEvent.keyboard("{ArrowDown}");
        await on("Share");
        for (const key of ["{ArrowRight}", "{Enter}", " "]) {
          await userEvent.keyboard(key);
          // Named by its row. Its first item is disabled.
          await expect.element(menu("Share")).toBeVisible();
          await on("Copy the link");
          await expect.element(row).toHaveAttribute("aria-expanded", "true");
          await userEvent.keyboard("{ArrowLeft}");
          await gone("Share");
          await on("Share");
          await expect.element(row).toHaveAttribute("aria-expanded", "false");
        }
        // A disabled one says what it is, and the keys pass over it.
        await expect.element(item("Export")).toHaveAttribute("aria-disabled", "true");
        await expect.element(item("Export")).toHaveAttribute("aria-expanded", "false");
        await userEvent.keyboard("{ArrowDown}");
        await on("Delete");
      });

      // behavior: Menu.leavesSubmenus
      test("Escape and the key that points back close the innermost menu alone", async () => {
        await mount("menuSubmenus");
        (trigger().element() as HTMLElement).focus();
        await userEvent.keyboard("{Enter}");
        await on("Rename");
        for (const key of ["{Escape}", "{ArrowLeft}"]) {
          await userEvent.keyboard("{End}{ArrowUp}{ArrowRight}");
          await on("Copy the link");
          await userEvent.keyboard("{ArrowDown}{ArrowRight}");
          await on("The team");
          await userEvent.keyboard(key);
          await gone("Send to");
          await on("Send to");
          await expect.element(menu("Share")).toBeVisible();
          await userEvent.keyboard(key);
          await gone("Share");
          await on("Share");
          await expect.element(menu("Report actions")).toBeVisible();
        }
        // It closes nothing where there is no submenu, and Escape closes the last.
        await userEvent.keyboard("{ArrowLeft}");
        await on("Share");
        await userEvent.keyboard("{Escape}");
        await gone("Report actions");
        await expect.element(trigger()).toHaveFocus();
      });

      // behavior: Menu.choosesInSubmenu
      test("a choice in a submenu runs it, closes every menu and returns the focus", async () => {
        await mount("menuSubmenus");
        (trigger().element() as HTMLElement).focus();
        await userEvent.keyboard("{Enter}");
        await on("Rename");
        await userEvent.keyboard("{ArrowDown}{ArrowRight}");
        await on("Copy the link");
        await userEvent.keyboard("{End}{ArrowRight}");
        await on("The team");
        await userEvent.keyboard("{ArrowDown}");
        await on("Everyone");
        await userEvent.keyboard("{Enter}");
        await expect.element(chosen()).toHaveTextContent("Everyone");
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
        await expect.element(trigger()).toHaveFocus();
        await trigger().click();
        await item("Share").click();
        await item("Copy the link").click();
        await expect.element(chosen()).toHaveTextContent("Copy the link");
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
        await expect.element(trigger()).toHaveFocus();
      });

      test("the pointer opens the menu of the row it rests on, and closes it on another row", async () => {
        await mount("menuSubmenus");
        await trigger().click();
        await item("Share").hover();
        await expect.element(menu("Share")).toBeVisible();
        await expect.element(item("Share")).toHaveAttribute("data-highlighted");
        await item("Send to").hover();
        await expect.element(menu("Send to")).toBeVisible();
        await item("Everyone").hover();
        await expect.element(item("Everyone")).toHaveAttribute("data-highlighted");
        await expect.element(menu("Share")).toBeVisible();
        // The rows it came by keep their highlight.
        await expect.element(item("Share")).toHaveAttribute("data-highlighted");
        await item("Rename").hover();
        await gone("Share");
        await gone("Send to");
        await item("Delete").hover();
        await expect.element(item("Delete")).toHaveAttribute("data-highlighted");
        await expect.element(item("Share")).not.toHaveAttribute("data-highlighted");
      });

      test("a press on the row opens its menu, and another leaves it open", async () => {
        await mount("menuSubmenus");
        await trigger().click();
        await item("Share").click();
        await expect.element(menu("Share")).toBeVisible();
        await wait(300);
        await item("Share").click();
        await wait(300);
        await expect.element(menu("Share")).toBeVisible();
        await expect.element(item("Share")).toHaveAttribute("aria-expanded", "true");
        await expect.element(chosen()).toHaveTextContent("");
      });

      test("a touch opens it, and a click without a pointer on its first item", async () => {
        await mount("menuSubmenus");
        await trigger().click();
        const row = item("Share").element();
        const init = { bubbles: true, cancelable: true, pointerType: "touch", detail: 1 };
        for (const type of ["pointerdown", "pointerup", "click"])
          row.dispatchEvent(new PointerEvent(type, init));
        await expect.element(menu("Share")).toBeVisible();
        await userEvent.keyboard("{Escape}");
        await gone("Share");
        // As a screen reader sends it.
        (row as HTMLElement).click();
        await expect.element(menu("Share")).toBeVisible();
        await on("Copy the link");
      });

      test("the pointer crosses the other rows on its way to the submenu, and closes it on one", async () => {
        await mount("menuSubmenus");
        await trigger().click();
        const share = item("Share").element();
        await item("Share").hover();
        await expect.element(menu("Share")).toBeVisible();
        // Once it is placed.
        await wait(200);
        const row = share.getBoundingClientRect();
        const list = menu("Share").element().getBoundingClientRect();
        const [below, inside] = [item("Delete").element(), item("Send to").element()];
        const over = { x: row.right - 8, y: below.getBoundingClientRect().top + 2 };
        movePointer(share, share, { x: row.right - 30, y: row.bottom - 4 });
        movePointer(share, below, over);
        // Slower than the tenth of a second that Zag gives it.
        for (const x of [over.x + 1, over.x + 2]) {
          await wait(150);
          movePointer(below, below, { ...over, x });
        }
        movePointer(below, inside, { x: list.left + 8, y: list.bottom - 12 });
        await wait(400);
        await expect.element(menu("Share")).toBeVisible();
        await expect.element(item("Delete")).not.toHaveAttribute("data-highlighted");
        // Resting on the other row closes it, and gives that row the highlight.
        movePointer(inside, share, { x: row.right - 30, y: row.bottom - 4 });
        await wait(50);
        movePointer(share, below, over);
        await gone("Share");
        await expect.element(item("Delete")).toHaveAttribute("data-highlighted");
      });

      test("a press outside closes every menu", async () => {
        await mount("menuSubmenus");
        const outside = page.getByText("Outside").element().getBoundingClientRect();
        await trigger().click();
        await item("Share").click();
        await expect.element(menu("Share")).toBeVisible();
        await wait(300);
        await userEvent.click(document.documentElement, {
          position: { x: outside.x + 4, y: outside.y + 4 },
        });
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
        await expect.element(trigger()).toHaveFocus();
        await expect.element(chosen()).toHaveTextContent("");
      });

      test("it opens at the height of its row, on the side that has room", async () => {
        await mount("menuSubmenus");
        const beside = async (row: string, first: string) => {
          await item(row).click();
          await expect.element(menu(row)).toBeVisible();
          // Placed a frame after it opens, and grown to its size.
          await wait(400);
          const from = item(row).element().getBoundingClientRect();
          const to = menu(row).element().getBoundingClientRect();
          expect(
            Math.abs(item(first).element().getBoundingClientRect().top - from.top),
          ).toBeLessThan(1.5);
          return { from, to };
        };
        await trigger().click();
        const share = await beside("Share", "Locked");
        expect(Math.abs(share.to.left - share.from.right)).toBeLessThan(8);
        expect(takesPress(item("Copy the link").element())).toBe(true);
        await userEvent.keyboard("{Escape}{Escape}");
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
        await page.getByRole("button", { name: "At the end" }).click();
        const more = await beside("More", "Print");
        expect(Math.abs(more.to.right - more.from.left)).toBeLessThan(8);
      });

      test("a submenu is in reach of a screen reader, and the page behind is not", async () => {
        await mount("menuSubmenus");
        const outside = page.getByText("Outside").element();
        await trigger().click();
        await item("Share").click();
        await item("Send to").click();
        await expect.element(menu("Send to")).toBeVisible();
        await wait(100);
        expect(hiddenFromAssistiveTechnology(outside)).toBe(true);
        for (const name of ["Report actions", "Share", "Send to"])
          expect(hiddenFromAssistiveTechnology(menu(name).element())).toBe(false);
        // The focus stays in the innermost.
        await tab();
        expect(holdsFocus(menu("Send to"))).toBe(true);
      });

      test("the page keys and typing move in the submenu alone", async () => {
        await mount("menuSubmenus");
        await trigger().click();
        await expect.poll(() => holdsFocus(menu("Report actions"))).toBe(true);
        await userEvent.keyboard("sh");
        await on("Share");
        await userEvent.keyboard("{ArrowRight}");
        await on("Copy the link");
        await userEvent.keyboard("{PageDown}");
        await on("Send to");
        await userEvent.keyboard("{PageUp}");
        await on("Copy the link");
        await wait(SEARCH_OVER);
        await userEvent.keyboard("se");
        await on("Send to");
        await expect.element(item("Share")).toHaveAttribute("data-highlighted");
        await expect.element(item("Delete")).not.toHaveAttribute("data-highlighted");
      });

      test("the keys and the side are mirrored from right to left", async () => {
        const previous = document.documentElement.dir;
        document.documentElement.dir = "rtl";
        try {
          await mount("menuSubmenus");
          (trigger().element() as HTMLElement).focus();
          await userEvent.keyboard("{Enter}");
          await on("Rename");
          await userEvent.keyboard("{ArrowDown}");
          await on("Share");
          await userEvent.keyboard("{ArrowRight}");
          await wait(100);
          await gone("Share");
          await userEvent.keyboard("{ArrowLeft}");
          await on("Copy the link");
          await wait(400);
          const row = item("Share").element().getBoundingClientRect();
          const list = menu("Share").element().getBoundingClientRect();
          expect(Math.abs(list.right - row.left)).toBeLessThan(8);
          await userEvent.keyboard("{ArrowRight}");
          await gone("Share");
          await on("Share");
        } finally {
          document.documentElement.dir = previous;
        }
      });

      test("a context menu has them too, and gives the focus back to its region", async () => {
        await mount("menuSubmenus");
        const region = page.getByRole("group", { name: "File actions" });
        (region.element() as HTMLElement).focus();
        await userEvent.keyboard("{Shift>}{F10}{/Shift}");
        await expect.element(menu("File actions")).toBeVisible();
        await expect.poll(() => holdsFocus(menu("File actions"))).toBe(true);
        await userEvent.keyboard("{ArrowDown}");
        await on("Move to");
        await userEvent.keyboard("{ArrowRight}");
        await on("Archive");
        await userEvent.keyboard("{Enter}");
        await expect.element(chosen()).toHaveTextContent("Archive");
        await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
        await expect.element(region).toHaveFocus();
      });
    });
  });
}
