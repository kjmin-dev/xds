import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { PART_NAMES } from "../scenarios/parts.ts";

export function describeRootParts(mount: Mount) {
  describe("Root parts", () => {
    test("every component's root element has its root part and the class, id and data attributes the app gives it", async () => {
      await mount("parts");
      const rooted = (name: string) => {
        const elements = document.querySelectorAll(`.app-${name}`);
        expect(elements, `.app-${name}`).toHaveLength(1);
        expect(elements[0]?.classList.contains(`acme-${name}`), `.app-${name}`).toBe(true);
        // The id and the `data-*` attribute the app gives go on the same element.
        expect(elements[0]?.id, `.app-${name}`).toBe(`app-${name}`);
        expect(elements[0]?.getAttribute("data-testid"), `.app-${name}`).toBe(`app-${name}`);
        expect(document.querySelectorAll(`[data-testid="app-${name}"]`)).toHaveLength(1);
      };
      const opened = new Set(["menu", "popover", "tooltip", "dialog"]);
      for (const name of PART_NAMES) if (!opened.has(name)) rooted(name);
      // A toast's root is its surface, not the region across the bottom of the window that it
      // rises in, which is in the top layer as a popover.
      const toast = document.querySelector(".app-toast");
      expect(toast?.hasAttribute("popover")).toBe(false);
      expect(toast?.parentElement?.closest("[popover]")).not.toBeNull();
      await page.getByRole("button", { name: "Export" }).hover();
      await expect.element(page.getByRole("tooltip"), { timeout: 3000 }).toBeVisible();
      rooted("tooltip");
      const trigger = page.getByRole("button", { name: "Options" });
      // Held before the menu opens: an open menu is modal, and hides it from a role query.
      const button = trigger.element();
      await trigger.click();
      await expect.element(page.getByRole("menu")).toBeVisible();
      rooted("menu");
      // The app's `data-*` reach a menu's trigger, and the id the menu gives it stays, so that
      // what the menu's parts say about each other holds.
      expect(button.getAttribute("data-testid")).toBe("app-trigger");
      expect(button.id).not.toBe("app-trigger");
      expect(button.getAttribute("aria-controls")).toBe("app-menu");
      // Escape is for the top layer, which the tooltip of the button before is until it has gone.
      await expect.poll(() => document.querySelector(".app-tooltip")).toBeNull();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Details" }).click();
      await expect.element(page.getByRole("dialog", { name: "Popover" })).toBeVisible();
      rooted("popover");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Open the dialog" }).click();
      await expect.element(page.getByRole("dialog")).toBeVisible();
      rooted("dialog");
    });
  });
}
