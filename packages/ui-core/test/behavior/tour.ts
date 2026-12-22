import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, tab } from "./helpers.ts";

const card = (name: string) => page.getByRole("dialog", { name });
const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
const box = (element: Element) => element.getBoundingClientRect();
const light = () => document.querySelector(".acme-tour__light") as HTMLElement;

/** How far the light's box is from its element's, all around: some room, the same everywhere. */
const around = (id: string) => {
  const target = box(document.getElementById(id) as HTMLElement);
  const lit = box(light());
  return [
    target.left - lit.left,
    target.top - lit.top,
    lit.right - target.right,
    lit.bottom - target.bottom,
  ].map(Math.round);
};

const inWindow = (element: Element) => {
  const { left, top, right, bottom } = box(element);
  return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
};

export function describeTour(mount: Mount) {
  describe("Tour", () => {
    const { innerWidth: width, innerHeight: height } = window;
    beforeEach(() => page.viewport(800, 600));
    afterEach(() => page.viewport(width, height));

    // behavior: Tour.pointsAtTarget
    test("lights each target, scrolled into view, with the card beside it in the window", async () => {
      await mount("tour");
      await press("Start the tour");
      await expect.element(card("Near")).toBeVisible();
      await expect.poll(() => around("near-target")).toEqual([4, 4, 4, 4]);
      const near = document.getElementById("near-target") as HTMLElement;
      await expect.poll(() => box(card("Near").element()).top).toBeGreaterThan(box(near).bottom);
      // Near the left edge the card is moved into the window instead of centered on its target.
      expect(inWindow(card("Near").element())).toBe(true);
      await press("Next");
      const far = document.getElementById("far-target") as HTMLElement;
      await expect.element(card("Far")).toBeVisible();
      await expect.poll(() => inWindow(far)).toBe(true);
      await expect.poll(() => around("far-target")).toEqual([4, 4, 4, 4]);
      // It stays with the target as the page moves, on the side with the room.
      const bottom = () => box(card("Far").element()).bottom;
      window.scrollBy(0, box(far).top - 500);
      await expect.poll(() => around("far-target")).toEqual([4, 4, 4, 4]);
      await expect.poll(() => bottom() < box(far).top).toBe(true);
      expect(inWindow(card("Far").element())).toBe(true);
      await page.viewport(500, 600);
      await expect.poll(() => inWindow(card("Far").element())).toBe(true);
      // One that is not on the page, and none at all, put the card in the middle.
      for (const name of ["Missing", "Last"]) {
        await press("Next");
        await expect.element(card(name)).toBeVisible();
        await expect.poll(() => getComputedStyle(light()).display).toBe("none");
        await expect
          .poll(() => {
            const { left, right, top, bottom } = box(card(name).element());
            return Math.abs(left + right - innerWidth) + Math.abs(top + bottom - innerHeight);
          })
          .toBeLessThan(3);
      }
    });

    // behavior: Tour.movesFocus
    test("the focus goes to the card with each step, stays in it, and goes back", async () => {
      await mount("tour");
      const start = page.getByRole("button", { name: "Start the tour" });
      await start.click();
      await expect.element(card("Near")).toHaveFocus();
      await expect.element(card("Near")).toHaveAttribute("aria-modal", "true");
      await expect.element(card("Near")).toHaveAccessibleDescription(/Step 1 of 4.*At the top\./);
      expect(card("Near").element().id).toBe("guide");
      expect([...card("Near").element().classList].sort()).toEqual(["acme-tour", "app-guide"]);
      for (let stop = 0; stop < 4; stop++) {
        await tab();
        expect(holdsFocus(card("Near"))).toBe(true);
      }
      await press("Next");
      await expect.element(card("Far")).toHaveFocus();
      await press("Back");
      await expect.element(card("Near")).toHaveFocus();
      // A press on the page is not one that ends the tour.
      await userEvent.click(document.elementFromPoint(780, 580) as Element, {
        position: { x: 780, y: 580 },
      });
      await expect.element(card("Near")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect.element(start).toHaveFocus();
      await expect
        .element(page.getByRole("status", { name: "Completed" }))
        .toHaveTextContent("false");
    });

    test("the last step finishes the tour", async () => {
      await mount("tour");
      await press("Start the tour");
      for (let step = 0; step < 3; step++) await press("Next");
      await press("Finish");
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect
        .element(page.getByRole("status", { name: "Completed" }))
        .toHaveTextContent("true");
    });
  });
}
