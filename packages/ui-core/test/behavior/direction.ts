import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { selectField, tab } from "./helpers.ts";

/** What follows the direction of the part of the page it is in, and not only the page's own. */
export function describeDirection(mount: Mount) {
  describe("Writing direction", () => {
    const middle = (element: Element) => {
      const { left, width } = element.getBoundingClientRect();
      return left + width / 2;
    };
    const directionOf = (element: Element) => getComputedStyle(element).direction;

    // behavior: Slider.followsDirection
    test("a slider runs from right to left, and its arrow keys go the way they point", async () => {
      await mount("direction");
      const slider = page.getByRole("slider", { name: "Volume" });
      const track = slider.element().parentElement as HTMLElement;
      const { left, right, width } = track.getBoundingClientRect();
      await expect
        .poll(() => Math.abs(middle(slider.element()) - (right - width / 4)))
        .toBeLessThan(2);
      await userEvent.click(track, { position: { x: width * 0.2, y: 4 } });
      await expect.element(slider).toHaveAttribute("aria-valuenow", "80");
      expect(middle(slider.element())).toBeLessThan(left + width * 0.3);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(slider).toHaveAttribute("aria-valuenow", "81");
    });

    // behavior: Calendar.followsDirection
    test("a calendar's arrow keys go the way they point", async () => {
      await mount("direction");
      const day = page.getByRole("button", { name: /March 10, 2026/ });
      day.element().focus();
      await userEvent.keyboard("{ArrowLeft}");
      const next = page.getByRole("button", { name: /March 11, 2026/ });
      await expect.element(next).toHaveFocus();
      expect(middle(next.element())).toBeLessThan(middle(day.element()));
    });

    test("a tree opens a branch with the arrow toward its end", async () => {
      await mount("direction");
      const branch = page.getByRole("treeitem", { name: "src" });
      branch.element().focus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(page.getByRole("treeitem", { name: "a.ts" })).toBeVisible();
    });

    test("a field takes the direction around it, and so does what it opens", async () => {
      await mount("direction");
      const seats = page.getByRole("spinbutton", { name: "Seats" });
      await expect.poll(() => directionOf(seats.element())).toBe("rtl");
      await selectField("Plan").click();
      const list = page.getByRole("listbox", { name: "Plan" });
      await expect.element(list).toBeVisible();
      expect(directionOf(list.element())).toBe("rtl");
    });

    test("a rail's tooltip is on the side of the content", async () => {
      await mount("direction");
      const home = page.getByRole("button", { name: "Home" });
      page.getByRole("treeitem", { name: "src" }).element().focus();
      await tab();
      await expect.element(home).toHaveFocus();
      const tip = page.getByRole("tooltip", { name: "Home" });
      await expect.element(tip).toBeVisible();
      expect(middle(tip.element())).toBeLessThan(home.element().getBoundingClientRect().left);
    });

    test("a change of the direction turns what is drawn already", async () => {
      await mount("direction");
      const slider = page.getByRole("slider", { name: "Volume" });
      const part = document.getElementById("part") as HTMLElement;
      part.dir = "ltr";
      const offset = () => {
        const track = (slider.element().parentElement as HTMLElement).getBoundingClientRect();
        return Math.abs(middle(slider.element()) - (track.left + track.width / 4));
      };
      await expect.poll(offset).toBeLessThan(2);
    });
  });
}
