import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { hiddenFromAssistiveTechnology, holdsFocus, tab } from "./helpers.ts";

const viewer = (name: string) => page.getByRole("dialog", { name });

export function describeLightbox(mount: Mount) {
  describe("Lightbox", () => {
    // behavior: Lightbox.trapsFocus
    test("takes the focus, keeps it, and gives it back, over a page that does not scroll", async () => {
      await mount("lightbox");
      const opener = page.getByRole("button", { name: "Open the photos" });
      const button = opener.element();
      await opener.click();
      const dialog = viewer("First photo");
      await expect.element(dialog).toHaveFocus();
      await expect.element(dialog).toHaveAttribute("aria-modal", "true");
      await expect.element(dialog).toHaveAccessibleDescription("Taken at night");
      expect(dialog.element().id).toBe("photos");
      expect([...dialog.element().classList].sort()).toEqual(["acme-lightbox", "app-photos"]);
      expect(getComputedStyle(document.body).overflowY).toBe("hidden");
      await expect.poll(() => hiddenFromAssistiveTechnology(button)).toBe(true);
      const visited = new Set<string | null>();
      for (let stop = 0; stop < 6; stop++) {
        await tab();
        expect(holdsFocus(dialog)).toBe(true);
        visited.add(document.activeElement?.getAttribute("aria-label") ?? null);
      }
      expect(visited).toContain("Close");
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
      expect(getComputedStyle(document.body).overflowY).not.toBe("hidden");
    });

    // behavior: Lightbox.navigates
    test("its controls and the arrow keys go through the items and stop at the ends", async () => {
      await mount("lightbox");
      await page.getByRole("button", { name: "Open the photos" }).click();
      const next = page.getByRole("button", { name: "Next slide" });
      const previous = page.getByRole("button", { name: "Previous slide" });
      await expect.element(previous).toHaveAttribute("aria-disabled", "true");
      // The viewer takes the focus a frame after it is drawn, and the keys work from then on.
      await expect.element(viewer("First photo")).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(viewer("First photo")).toBeVisible();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(viewer("Second photo")).toBeVisible();
      await expect.element(page.getByRole("img", { name: "Second photo" })).toBeVisible();
      await next.click();
      await expect.element(viewer("Third photo")).toBeVisible();
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      // The control that has nowhere to go keeps the focus, so the keyboard is not lost.
      (next.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}{ArrowRight}");
      await expect.element(viewer("Third photo")).toBeVisible();
      await expect.element(next).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(viewer("Second photo")).toBeVisible();
      await page.getByRole("button", { name: "Close" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    });

    test("the arrow keys follow the items from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("lightbox");
        await page.getByRole("button", { name: "Open the photos" }).click();
        await expect.element(viewer("First photo")).toHaveFocus();
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(viewer("Second photo")).toBeVisible();
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(viewer("First photo")).toBeVisible();
      } finally {
        document.documentElement.dir = previous;
      }
    });

    test("a zoomed picture is larger than its stage, which scrolls, and the next one is not", async () => {
      await mount("lightbox");
      await page.getByRole("button", { name: "Open the photos" }).click();
      const zoom = page.getByRole("button", { name: "Zoom" });
      const stage = () => document.querySelector(".acme-lightbox__media-wrap") as HTMLElement;
      await expect.element(zoom).toHaveAttribute("aria-pressed", "false");
      expect(stage().scrollWidth).toBe(stage().clientWidth);
      await zoom.click();
      await expect.element(zoom).toHaveAttribute("aria-pressed", "true");
      await expect.poll(() => stage().scrollWidth).toBeGreaterThan(stage().clientWidth);
      await page.getByRole("button", { name: "Next slide" }).click();
      await expect.element(zoom).toHaveAttribute("aria-pressed", "false");
    });
  });
}
