import { describe, expect, test } from "vitest";
import { type Locator, page } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { dateField, selectField } from "./helpers.ts";

export function describeDateTimePicker(mount: Mount) {
  describe("DateTimePicker", () => {
    const day = (label: string) => dateField(`${label} date`);
    const time = (label: string) => selectField(`${label} time`);
    const shown = (field: Locator) =>
      (field.element().textContent ?? "").replace(/\s+/g, " ").trim();
    const chooseDay = async (label: string, name: string) => {
      await day(label).click();
      await page.getByRole("grid").getByRole("button", { name, exact: false }).click();
    };
    const chooseTime = async (label: string, name: RegExp) => {
      await time(label).click();
      await page.getByRole("option", { name }).click();
    };
    const offered = async (field: Locator) => {
      await field.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      const texts = list
        .getByRole("option")
        .elements()
        .map((option) => (option.textContent ?? "").replace(/\s+/g, " ").trim());
      return { first: texts[0], last: texts.at(-1) };
    };

    test("choosing a day keeps the time, and choosing a time keeps the day", async () => {
      // behavior: DateTimePicker.picksDateAndTime
      await mount("date-time-picker");
      await chooseDay("Publish", "March 10, 2026");
      await expect.element(page.getByText("Value: 2026-03-10T14:30")).toBeVisible();
      await chooseTime("Publish", /^3:00\sPM$/);
      await expect.element(page.getByText("Value: 2026-03-10T15:00")).toBeVisible();
    });

    test("only the first and the last day limit the times, and the value stays inside", async () => {
      // behavior: DateTimePicker.staysInRange
      await mount("date-time-picker");
      await chooseTime("Publish", /^11:30\sPM$/);
      await expect.element(page.getByText("Value: 2026-03-11T23:30")).toBeVisible();
      await chooseDay("Publish", "March 12, 2026");
      await expect.element(page.getByText("Value: 2026-03-12T17:30")).toBeVisible();
      expect(await offered(time("Publish"))).toEqual({ first: "12:00 AM", last: "5:30 PM" });
    });

    test("a 24-hour clock is used where it is asked for", async () => {
      // behavior: DateTimePicker.hourCycle
      await mount("date-time-picker");
      await expect.poll(() => shown(time("Publish"))).toBe("2:30 PM");
      await expect.poll(() => shown(time("Meeting"))).toBe("14:30");
      await chooseTime("Meeting", /^15:00$/);
      await expect.poll(() => shown(time("Meeting"))).toBe("15:00");
    });

    test("a disabled one opens neither", async () => {
      await mount("date-time-picker");
      await expect.element(day("Archive")).toBeDisabled();
      await expect.element(time("Archive")).toBeDisabled();
    });
  });
}
