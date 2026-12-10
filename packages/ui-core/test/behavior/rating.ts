import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";
const star = (rating: string, name: string) =>
  page.getByRole("radiogroup", { name: rating }).getByRole("radio", { name, exact: true });
const stars = (rating: string) =>
  page.getByRole("radiogroup", { name: rating }).getByRole("radio").elements();
export function describeRating(mount: Mount) {
  describe("Rating", () => {
    test("half-star steps submit and reset to the initial rating", async () => {
      await mount("rating");
      const form = document.getElementById("rating-form") as HTMLFormElement;
      const score = () => new FormData(form).get("score");
      expect(score()).toBe("2.5");
      await tab();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(score).toBe("3");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(score).toBe("2.5");
      await userEvent.keyboard("{End}");
      await expect.poll(score).toBe("5");
      await userEvent.keyboard("{Home}");
      await expect.poll(score).toBe("0");
      form.reset();
      await expect.poll(score).toBe("2.5");
      const group = page.getByRole("radiogroup", { name: "Average" });
      await expect.element(group).toHaveAttribute("aria-readonly", "true");
    });
    test("a rating without a name submits nothing", async () => {
      await mount("rating");
      const form = document.getElementById("rating-form") as HTMLFormElement;
      expect([...new FormData(form).keys()]).toEqual(["score"]);
      await star("Unnamed", "4 / 5").click();
      await expect.element(star("Unnamed", "4 / 5")).toBeChecked();
      expect([...new FormData(form).keys()]).toEqual(["score"]);
    });
    test("a rating is one tab stop, read-only too, and a disabled one is none", async () => {
      await mount("rating");
      await tab();
      await expect.element(star("Review", "2.5 / 5")).toHaveFocus();
      await tab();
      await expect.element(star("Unnamed", "1 / 5")).toHaveFocus();
      await tab();
      await expect.element(star("Average", "4.5 / 5")).toHaveFocus();
      await tab();
      await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
      expect(stars("Disabled").map((item) => (item as HTMLButtonElement).disabled)).toEqual([
        true,
        true,
        true,
        true,
        true,
      ]);
    });
    test("a star that takes no press keeps its color under the pointer", async () => {
      await mount("rating");
      for (const rating of ["Average", "Disabled"]) {
        const [first, second] = stars(rating);
        if (!first || !second) throw new Error(`${rating} has no stars`);
        await userEvent.hover(first);
        expect(getComputedStyle(first).color).toBe(getComputedStyle(second).color);
      }
    });
    test("the focus ring is the focus color, not the star's", async () => {
      await mount("rating");
      const probe = document.body.appendChild(document.createElement("span"));
      probe.style.color = "var(--acme-color-border-focus)";
      await tab();
      await tab();
      const empty = star("Unnamed", "1 / 5");
      await expect.element(empty).toHaveFocus();
      expect(getComputedStyle(empty.element()).outlineColor).toBe(getComputedStyle(probe).color);
    });
  });
}
