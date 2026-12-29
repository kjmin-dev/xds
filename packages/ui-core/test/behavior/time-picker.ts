import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import {
  changesBehind,
  holdsFocus,
  isFocused,
  SEARCH_OVER,
  selectField,
  tab,
  wait,
} from "./helpers.ts";

export function describeTimePicker(mount: Mount) {
  describe("TimePicker", () => {
    // ICU writes a narrow no-break space before the day period, which `\s` matches.
    const time = (text: string) => new RegExp(`^${text.replace(" ", "\\s")}$`);
    // What a field shows, with its spaces made plain.
    const shown = (field: Locator) =>
      (field.element().textContent ?? "").replace(/\s+/g, " ").trim();

    test("a press opens the times with the chosen one selected, and choosing one shows it", async () => {
      await mount("time-picker");
      const reminder = selectField("Reminder time");
      await expect.poll(() => shown(reminder)).toBe("9:30 AM");
      await expect.element(reminder).toHaveAttribute("aria-haspopup", "listbox");
      await reminder.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      const chosen = list.getByRole("option", { name: time("9:30 AM") });
      await expect.element(chosen).toHaveAttribute("aria-selected", "true");
      await expect.element(chosen).toBeInViewport();
      await list.getByRole("option", { name: time("10:00 AM") }).click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.poll(() => shown(reminder)).toBe("10:00 AM");
      await expect.element(reminder).toHaveFocus();
      // The app gets the time on a 24-hour clock, whatever the locale shows.
      await expect.element(page.getByText("Time: 10:00")).toBeVisible();
    });

    test("Space chooses what typing found once the search is over", async () => {
      await mount("time-picker");
      const reminder = selectField("Reminder time");
      await reminder.click();
      const list = page.getByRole("listbox");
      await expect.poll(() => holdsFocus(list)).toBe(true);
      await userEvent.keyboard("11");
      await expect
        .poll(() => isFocused(list.getByRole("option", { name: time("11:00 AM") })))
        .toBe(true);
      await wait(SEARCH_OVER);
      await userEvent.keyboard(" ");
      await expect.element(list).not.toBeInTheDocument();
      await expect.poll(() => shown(reminder)).toBe("11:00 AM");
    });

    test("moving the highlight changes nothing on the page behind the list", async () => {
      await mount("time-picker");
      await selectField("Reminder time").click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      // Once the page behind the list is hidden, a frame after it opens.
      await wait(100);
      const changes = await changesBehind(list.element(), async () => {
        for (const text of ["10:00 AM", "10:30 AM", "11:00 AM"]) {
          await userEvent.keyboard("{ArrowDown}");
          await expect
            .poll(() => isFocused(list.getByRole("option", { name: time(text) })))
            .toBe(true);
        }
      });
      expect(changes).toEqual([]);
    });

    test("the list runs from min to max, step minutes apart", async () => {
      await mount("time-picker");
      await selectField("Reminder time").click();
      const options = page.getByRole("listbox").getByRole("option").elements();
      expect(options).toHaveLength(25);
      expect(options[0]?.textContent?.trim()).toMatch(time("8:00 AM"));
      expect(options[1]?.textContent?.trim()).toMatch(time("8:30 AM"));
      expect(options.at(-1)?.textContent?.trim()).toMatch(time("8:00 PM"));
    });

    test("typing the hour jumps to it, and Enter chooses it", async () => {
      await mount("time-picker");
      const reminder = selectField("Reminder time");
      await tab();
      await expect.element(reminder).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.poll(() => holdsFocus(list)).toBe(true);
      await userEvent.keyboard("2");
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: time("2:00 PM") })))
        .toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(page.getByText("Time: 14:00")).toBeVisible();
    });

    test("one that keeps its own submits HH:MM with its form, and goes back on reset", async () => {
      await mount("time-picker");
      const wake = selectField("Wake-up time");
      await expect.poll(() => shown(wake)).toBe("7:00 AM");
      await wake.click();
      await page.getByRole("option", { name: time("7:15 AM") }).click();
      await expect.poll(() => shown(wake)).toBe("7:15 AM");
      const form = wake.element().closest("form") as HTMLFormElement;
      expect(new FormData(form).get("wake")).toBe("07:15");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.poll(() => shown(wake)).toBe("7:00 AM");
      expect(new FormData(form).get("wake")).toBe("07:00");
    });
  });
}
