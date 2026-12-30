import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { changesBehind, holdsFocus, isFocused, SEARCH_OVER, tab, wait } from "./helpers.ts";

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
  });
}
