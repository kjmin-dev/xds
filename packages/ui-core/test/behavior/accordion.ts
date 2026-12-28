import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { QUESTIONS } from "../scenarios/accordion.ts";
import { holdsFocus, tab } from "./helpers.ts";

export function describeAccordion(mount: Mount) {
  describe("Accordion", () => {
    test("each title reports whether its body is open, and points at it", async () => {
      await mount("accordion");
      const seats = page.getByRole("button", { name: QUESTIONS[1].title });
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await expect.element(seats).toHaveAttribute("aria-expanded", "true");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
      await expect.element(page.getByText(QUESTIONS[1].content)).toBeVisible();
      await expect.element(page.getByText(QUESTIONS[0].content)).not.toBeVisible();
      const panel = document.getElementById(seats.element().getAttribute("aria-controls") ?? "");
      expect(panel?.textContent).toContain(QUESTIONS[1].content);
    });

    test("opening one item closes the other, unless several may be open", async () => {
      await mount("accordion");
      const button = (name: string) => page.getByRole("button", { name });
      await button(QUESTIONS[0].title).click();
      await expect.element(button(QUESTIONS[0].title)).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
      await expect.element(button(QUESTIONS[1].title)).toHaveAttribute("aria-expanded", "false");
      await button("Privacy").click();
      await expect.element(button("Privacy")).toHaveAttribute("aria-expanded", "true");
      await expect.element(button("Notifications")).toHaveAttribute("aria-expanded", "true");
    });

    test("Enter and Space toggle the focused item", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await tab();
      await expect.element(cancel).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard(" ");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
    });

    test("a click with no press before it toggles an item that does not have focus", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      const title = cancel.element();
      expect(holdsFocus(cancel)).toBe(false);
      // As from a script, a voice command or other assistive technology.
      if (title instanceof HTMLElement) title.click();
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
    });

    const panelOf = (title: Locator) => {
      const panel = document.getElementById(title.element().getAttribute("aria-controls") ?? "");
      if (!panel) throw new Error("the title controls no panel");
      return panel;
    };

    test("a body opens from nothing and closes to nothing, with no jump on the way", async () => {
      await mount("accordion");
      const closing = page.getByRole("button", { name: QUESTIONS[1].title });
      const opening = page.getByRole("button", { name: QUESTIONS[0].title });
      const panels = { closing: panelOf(closing), opening: panelOf(opening) };
      const height = (panel: HTMLElement) => panel.getBoundingClientRect().height;
      const open = height(panels.closing);
      expect(open).toBeGreaterThan(20);
      // Long enough to be stopped and looked at.
      for (const panel of Object.values(panels)) {
        panel.style.setProperty("--acme-motion-duration-normal", "60s");
      }
      await opening.click();
      await expect.poll(() => panels.closing.getAnimations().length).toBeGreaterThan(0);
      await expect.poll(() => panels.opening.getAnimations().length).toBeGreaterThan(0);
      /** The height at a time from 0 to 1 of the way. */
      const heightAt = (panel: HTMLElement, progress: number) => {
        for (const animation of panel.getAnimations()) {
          animation.pause();
          animation.currentTime = progress * 60_000;
        }
        return height(panel);
      };
      const steps = [0, 0.1, 0.3, 0.5, 0.7, 0.9, 0.9999];
      const closed = steps.map((step) => heightAt(panels.closing, step));
      const opened = steps.map((step) => heightAt(panels.opening, step));
      expect(Math.abs((closed[0] ?? 0) - open)).toBeLessThan(1);
      expect(closed.at(-1)).toBeLessThan(1);
      expect(opened[0]).toBeLessThan(1);
      expect(Math.abs((opened.at(-1) ?? 0) - open)).toBeLessThan(1);
      expect(closed).toEqual([...closed].sort((a, b) => b - a));
      expect(opened).toEqual([...opened].sort((a, b) => a - b));
      for (const panel of Object.values(panels)) {
        for (const animation of panel.getAnimations()) animation.finish();
      }
      // Hidden once it has closed, and only then.
      await expect.element(panels.closing).toHaveAttribute("hidden", "until-found");
      await expect.element(panels.opening).not.toHaveAttribute("hidden");
      expect(Math.abs(height(panels.opening) - open)).toBeLessThan(1);
    });

    test("find in page opens a closed body", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await expect.element(panelOf(cancel)).toHaveAttribute("hidden", "until-found");
      // The search skips what `visibility` hides.
      expect(getComputedStyle(panelOf(cancel)).visibility).toBe("visible");
      // What the browser sends a hidden element it is about to show.
      panelOf(cancel).dispatchEvent(new Event("beforematch", { bubbles: true }));
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
    });

    test("with less motion, a body is open or closed at once", async () => {
      await mount("accordion");
      document.documentElement.dataset.motion = "reduced";
      try {
        const closing = page.getByRole("button", { name: QUESTIONS[1].title });
        const opening = page.getByRole("button", { name: QUESTIONS[0].title });
        const open = panelOf(closing).getBoundingClientRect().height;
        await opening.click();
        await expect.element(panelOf(closing)).toHaveAttribute("hidden", "until-found");
        for (const title of [closing, opening]) expect(panelOf(title).getAnimations()).toEqual([]);
        expect(panelOf(closing).getBoundingClientRect().height).toBe(0);
        expect(Math.abs(panelOf(opening).getBoundingClientRect().height - open)).toBeLessThan(1);
      } finally {
        delete document.documentElement.dataset.motion;
      }
    });
  });
}
