import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { focusedDay, fromTheApp, wait } from "./helpers.ts";

const day = (name: string) => page.getByRole("grid").getByRole("button", { name, exact: false });
const heading = () => document.querySelector(".acme-date-picker__heading")?.textContent?.trim();
const chosen = (date: string) => page.getByText(`Chosen: ${date}`);

export function describeCalendar(mount: Mount) {
  describe("Calendar", () => {
    test("shows the chosen month inline and updates value on day selection", async () => {
      await mount("calendar");
      await expect.element(page.getByText("March 2026")).toBeVisible();
      await expect.element(page.getByText("Chosen: 2026-03-10")).toBeVisible();
      const day15 = page.getByRole("button", { name: /March 15, 2026/ });
      await day15.click();
      await expect.element(page.getByText("Chosen: 2026-03-15")).toBeVisible();
    });

    // behavior: Calendar.movesFocusWithKeys
    test("the keys move the focus itself, and Enter and Space choose the day it is on", async () => {
      await mount("calendar-months");
      await day("March 12, 2026").click();
      await expect.element(chosen("2026-03-12")).toBeVisible();
      await expect.poll(focusedDay).toBe("Thursday, March 12, 2026");
      for (const [key, name] of [
        ["ArrowRight", "Friday, March 13, 2026"],
        ["ArrowDown", "Friday, March 20, 2026"],
        ["ArrowLeft", "Thursday, March 19, 2026"],
        ["ArrowUp", "Thursday, March 12, 2026"],
        ["PageDown", "Sunday, April 12, 2026"],
        ["Home", "Wednesday, April 1, 2026"],
        ["End", "Thursday, April 30, 2026"],
        ["PageUp", "Monday, March 30, 2026"],
        ["ArrowDown", "Monday, April 6, 2026"],
      ] as const) {
        await userEvent.keyboard(`{${key}}`);
        await expect.poll(focusedDay, { message: key }).toBe(name);
        const ringed = document.activeElement?.matches(":focus-visible");
        expect({ key, ringed }).toEqual({ key, ringed: true });
      }
      await expect.element(chosen("2026-03-12")).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect.element(chosen("2026-04-06")).toBeVisible();
      await wait(50);
      expect(focusedDay()).toBe("Monday, April 6, 2026");
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(focusedDay).toBe("Tuesday, April 7, 2026");
      await userEvent.keyboard(" ");
      await expect.element(chosen("2026-04-07")).toBeVisible();
      await wait(50);
      expect(focusedDay()).toBe("Tuesday, April 7, 2026");
    });

    // behavior: Calendar.movesFocusWithKeys
    test("the focus stays in it at its last day, and as a month button is disabled", async () => {
      await mount("calendar-months");
      const next = page.getByRole("button", { name: "Next month" });
      await next.click();
      await expect.poll(heading).toBe("April 2026");
      // A month button that can still be pressed keeps the focus.
      await wait(100);
      (next.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(heading).toBe("May 2026");
      await expect.element(next).toBeDisabled();
      await expect.poll(focusedDay).toContain("May");
      await userEvent.keyboard("{End}{ArrowRight}{PageDown}");
      await expect.poll(focusedDay).toBe("Wednesday, May 20, 2026");
      await wait(100);
      expect(focusedDay()).toBe("Wednesday, May 20, 2026");
    });

    // behavior: Calendar.followsValue
    test("a day the app sets is shown in its month, and takes no focus from the page", async () => {
      await mount("calendar-months");
      const before = page.getByRole("button", { name: "Set to March 10" });
      (before.element() as HTMLElement).focus();
      fromTheApp("Set to May 12");
      await expect.poll(heading).toBe("May 2026");
      await expect
        .element(page.getByRole("gridcell", { name: "May 12, 2026", exact: false }))
        .toHaveAttribute("aria-selected", "true");
      await expect.element(day("May 12, 2026")).toHaveAttribute("tabindex", "0");
      await wait(50);
      await expect.element(before).toHaveFocus();

      // Nor once the person has left the calendar for no control at all.
      await day("May 13, 2026").click();
      await expect.poll(focusedDay).toBe("Wednesday, May 13, 2026");
      await page.getByText("Chosen: 2026-05-13").click();
      await expect.poll(focusedDay).toBe(null);
      fromTheApp("Set to March 10");
      await expect.poll(heading).toBe("March 2026");
      await wait(100);
      expect(focusedDay()).toBe(null);
    });

    // behavior: Calendar.followsValue
    test("a person looking at another month stays there, and one in it goes with the day", async () => {
      await mount("calendar-months");
      await page.getByRole("button", { name: "Next month" }).click();
      await expect.poll(heading).toBe("April 2026");
      fromTheApp("Set to March 10");
      await wait(100);
      expect(heading()).toBe("April 2026");
      (page.getByRole("grid").element().querySelector('[tabindex="0"]') as HTMLElement).focus();
      expect(focusedDay()).toContain("April");
      fromTheApp("Set to May 12");
      await expect.poll(focusedDay).toBe("Tuesday, May 12, 2026");
    });

    // behavior: Calendar.keepsUnavailableDays
    test("a day that is unavailable says so, and neither a press nor a key chooses it", async () => {
      await mount("unavailable-days");
      const shown = (date: string) => page.getByText(`Day: ${date}`);
      const cell = (name: string) =>
        page.getByRole("grid").getByRole("gridcell", { name, exact: false });
      await expect.element(cell("March 18, 2026")).toHaveAttribute("aria-disabled", "true");
      await expect.element(cell("March 19, 2026")).not.toHaveAttribute("aria-disabled", "true");
      // Forced: without it, the click waits for the day to take presses.
      await day("March 18, 2026").click({ force: true });
      await wait(50);
      await expect.element(shown("2026-03-17")).toBeVisible();
      await day("March 16, 2026").click();
      await expect.element(shown("2026-03-16")).toBeVisible();
      // The keys go over it, and choose nothing on it.
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      await expect.poll(focusedDay).toBe("Wednesday, March 18, 2026");
      await userEvent.keyboard("{Enter} ");
      await wait(50);
      await expect.element(shown("2026-03-16")).toBeVisible();
      await userEvent.keyboard("{ArrowRight}{Enter}");
      await expect.element(shown("2026-03-19")).toBeVisible();
    });
  });
}
