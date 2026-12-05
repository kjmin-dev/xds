import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";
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
      form.reset();
      await expect.poll(score).toBe("2.5");
      const group = page.getByRole("radiogroup", { name: "Average" });
      await expect.element(group).toHaveAttribute("aria-readonly", "true");
    });
  });
}
