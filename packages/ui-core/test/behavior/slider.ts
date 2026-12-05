import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, sliderValue, tab } from "./helpers.ts";

export function describeSlider(mount: Mount) {
  describe("Slider", () => {
    test("each arrow key moves one step, and Home and End go to the ends", async () => {
      await mount("slider");
      const volume = page.getByRole("slider", { name: "Volume" });
      expect(sliderValue(volume)).toBe("60");
      await tab();
      await expect.element(volume).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(volume)).toBe("61");
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(() => sliderValue(volume)).toBe("62");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(() => sliderValue(volume)).toBe("61");
      await userEvent.keyboard("{End}");
      await expect.poll(() => sliderValue(volume)).toBe("100");
      await userEvent.keyboard("{Home}");
      await expect.poll(() => sliderValue(volume)).toBe("0");
    });

    test("the value snaps to the step, and a disabled slider takes no focus", async () => {
      await mount("slider");
      const fontSize = page.getByRole("slider", { name: "Font size" });
      await tab();
      await tab();
      await expect.element(fontSize).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(fontSize)).toBe("18");
      await userEvent.keyboard("{End}");
      await expect.poll(() => sliderValue(fontSize)).toBe("24");
      await tab();
      expect(holdsFocus(page.getByRole("slider", { name: "Balance" }))).toBe(false);
      expect(sliderValue(page.getByRole("slider", { name: "Balance" }))).toBe("30");
    });

    test("range mode moves two named thumbs without crossing", async () => {
      await mount("slider");
      const start = page.getByRole("slider", { name: "Price range, Start" });
      const end = page.getByRole("slider", { name: "Price range, End" });
      expect(sliderValue(start)).toBe("20");
      expect(sliderValue(end)).toBe("80");

      (start.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(start)).toBe("30");
      await userEvent.keyboard("{End}");
      // Start thumb cannot cross above the end thumb.
      await expect.poll(() => sliderValue(start)).toBe("80");

      (end.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(end)).toBe("90");
      await expect
        .element(page.getByRole("status", { name: "Price bounds" }))
        .toHaveTextContent("80-90");
    });

    test("form reset restores uncontrolled range sliders without firing change on controlled ones", async () => {
      await mount("slider");
      const budgetStart = page.getByRole("slider", { name: "Budget, Start" });
      const scoreStart = page.getByRole("slider", { name: "Score range, Start" });
      const form = budgetStart.element().closest("form") as HTMLFormElement;

      (budgetStart.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(budgetStart)).toBe("30");
      await expect
        .element(page.getByRole("status", { name: "Budget changes" }))
        .toHaveTextContent("1");

      (scoreStart.element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(scoreStart)).toBe("20");

      await page.getByRole("button", { name: "Reset" }).click();
      await expect.poll(() => sliderValue(scoreStart)).toBe("10");
      await expect.poll(() => new FormData(form).getAll("score")).toEqual(["10", "90"]);
      // Controlled range slider stays at its owner's value and does not emit a spurious change.
      await expect.poll(() => sliderValue(budgetStart)).toBe("30");
      await expect.poll(() => new FormData(form).getAll("budget")).toEqual(["30", "80"]);
      await expect
        .element(page.getByRole("status", { name: "Budget changes" }))
        .toHaveTextContent("1");
    });
  });
}
