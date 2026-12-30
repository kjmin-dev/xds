import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, sliderValue, tab, wait } from "./helpers.ts";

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

    // behavior: Slider.reportsEnd
    test("the app hears once that a change is over, after the last of its values", async () => {
      await mount("slider-end");
      const heard = page.getByLabelText("Heard", { exact: true });
      const forget = async () => {
        await page.getByRole("button", { name: "Forget" }).click();
        await expect.element(heard).toHaveTextContent("");
      };
      const thumb = (name: string) => page.getByRole("slider", { name });
      const middle = (element: Element) => {
        const { left, width, top, height } = element.getBoundingClientRect();
        return { clientX: left + width / 2, clientY: top + height / 2 };
      };
      /** Drags a thumb along its track, by steps of its width, and gives what lets go of it. */
      const drag = async (name: string, by: readonly number[]) => {
        const element = thumb(name).element();
        const track = (element.parentElement as HTMLElement).getBoundingClientRect();
        const at = middle(element);
        const base = { bubbles: true, cancelable: true, button: 0, pointerId: 1, isPrimary: true };
        element.dispatchEvent(new PointerEvent("pointerdown", { ...base, buttons: 1, ...at }));
        let clientX = at.clientX;
        for (const part of by) {
          // The machine listens for the pointer once it has drawn that the thumb is held.
          await wait(50);
          clientX += part * track.width;
          document.dispatchEvent(
            new PointerEvent("pointermove", { ...base, buttons: 1, ...at, clientX }),
          );
        }
        await wait(50);
        return () =>
          document.dispatchEvent(new PointerEvent("pointerup", { ...base, ...at, clientX }));
      };

      for (const [name, first, last] of [
        ["Volume", 70, 80],
        ["Own", 60, 70],
      ] as const) {
        const drop = await drag(name, [0.1, 0.1]);
        await expect.element(heard).toHaveTextContent(`to ${first}, to ${last}`);
        expect(heard.element().textContent).not.toContain("end");
        drop();
        await expect.element(heard).toHaveTextContent(`to ${first}, to ${last}, end ${last}`);
        await forget();
      }

      // After each key, Up and Down too, and for the bounds of a range.
      (thumb("Volume").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await userEvent.keyboard("{ArrowUp}");
      await userEvent.keyboard("{End}");
      await expect
        .element(heard)
        .toHaveTextContent("to 81, end 81, to 82, end 82, to 100, end 100");
      // At its end already, it moves no further, and there is nothing to tell.
      await userEvent.keyboard("{ArrowRight}{ArrowUp}{End}");
      await forget();
      (thumb("Price, Start").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}{ArrowDown}");
      await expect.element(heard).toHaveTextContent("to 30-80, end 30-80, to 20-80, end 20-80");
      await forget();

      // A press that moves nothing.
      (await drag("Volume", []))();
      (await drag("Price, End", []))();
      (thumb("Own").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(heard).toHaveTextContent("to 71, end 71");
      expect(heard.element().textContent).toBe("to 71, end 71");
    });
  });
}
