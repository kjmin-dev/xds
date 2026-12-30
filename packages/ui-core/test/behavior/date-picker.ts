import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { START_ERROR, START_PLACEHOLDER } from "../scenarios/date-picker.ts";
import {
  dateField,
  focusedDay,
  hiddenFromAssistiveTechnology,
  holdsFocus,
  onDay,
  tab,
} from "./helpers.ts";

// A day of the open calendar, by its long English name ("March 10, 2026"), which the weekday
// comes before.
const day = (name: string) => page.getByRole("grid").getByRole("button", { name, exact: false });

export function describeDatePicker(mount: Mount) {
  describe("DatePicker", () => {
    test("a press opens the month of the chosen day, and choosing a day shows it", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await expect.element(due).toHaveTextContent("Mar 10, 2026");
      await expect.element(due).toHaveAttribute("aria-haspopup", "dialog");
      await expect.element(due).toHaveAttribute("aria-expanded", "false");
      const field = due.element();
      await due.click();
      const grid = page.getByRole("grid");
      await expect.element(grid).toBeVisible();
      await expect.element(grid).toHaveAccessibleName(/March 2026/);
      const dialog = page.getByRole("dialog", { name: "Due date" });
      await expect.element(dialog).toBeVisible();
      await expect.element(dialog).toHaveAttribute("aria-modal", "true");
      expect(field.getAttribute("aria-expanded")).toBe("true");
      // Named by what the page shows alone: a name of the toolkit's own would be in English.
      expect(field.hasAttribute("aria-label")).toBe(false);
      expect(dialog.element().hasAttribute("aria-label")).toBe(false);
      // Weekday column headers expand narrow abbreviations for screen readers, and month heading
      // updates politely when changing months.
      const headers = [
        ...dialog.element().querySelectorAll<HTMLTableCellElement>('th[scope="col"]'),
      ];
      expect(headers).toHaveLength(7);
      for (const header of headers) {
        expect(header.getAttribute("abbr")?.length ?? 0).toBeGreaterThan(2);
        expect(header.getAttribute("aria-label")).toBe(header.getAttribute("abbr"));
      }
      expect(
        dialog.element().querySelector(".acme-date-picker__heading")?.getAttribute("aria-live"),
      ).toBe("polite");
      await expect
        .element(page.getByRole("gridcell", { name: "March 10, 2026", exact: false }))
        .toHaveAttribute("aria-selected", "true");
      await day("March 20, 2026").click();
      await expect.element(grid).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 20, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("the arrow keys, Page Up and Down, Home and End move the focused day", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await tab();
      await expect.element(due).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).toBeVisible();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(focusedDay).toMatch(/March 11, 2026/);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(focusedDay).toMatch(/March 18, 2026/);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(focusedDay).toMatch(/March 17, 2026/);
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 10, 2026/);
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/April 2026/);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{End}");
      await expect.poll(focusedDay).toMatch(/March 31, 2026/);
      await userEvent.keyboard("{Home}");
      // The first day of the month, held at the minimum.
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{ArrowRight}");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 6, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("days before the minimum cannot be chosen, and Escape closes without choosing", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      await expect
        .element(page.getByRole("gridcell", { name: "March 4, 2026", exact: false }))
        .toHaveAttribute("aria-disabled", "true");
      // Forced: without it, the click waits for the day to take presses.
      await day("March 4, 2026").click({ force: true });
      await expect.element(page.getByRole("grid")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 10, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("the error describes the field until a day is chosen, and a disabled one stays shut", async () => {
      await mount("date-picker");
      const start = dateField("Start date");
      await expect.element(start).toHaveTextContent(START_PLACEHOLDER);
      await expect.element(start).toHaveAccessibleDescription(START_ERROR);
      await start.click();
      await expect.element(page.getByRole("grid")).toBeVisible();
      // Today, whatever day the checks run on.
      await expect.poll(focusedDay).not.toBeNull();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(page.getByText(START_ERROR)).not.toBeInTheDocument();
      await expect.element(start).not.toHaveTextContent(START_PLACEHOLDER);
      await expect.element(dateField("Locked")).toBeDisabled();
    });

    test("Tab stays in the open calendar, and the page behind is hidden from assistive technology", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      const behind = dateField("Start date").element();
      await due.click();
      const calendar = page.getByRole("dialog");
      await expect.element(calendar).toBeVisible();
      await expect.poll(() => holdsFocus(calendar)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await tab();
        expect(holdsFocus(calendar)).toBe(true);
      }
      await tab({ shift: true });
      expect(holdsFocus(calendar)).toBe(true);
      expect(hiddenFromAssistiveTechnology(behind)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(calendar).not.toBeInTheDocument();
      await expect.poll(() => hiddenFromAssistiveTechnology(behind)).toBe(false);
      await expect.element(due).toHaveFocus();
    });

    test("a month button disabled at min or max hands the focus to the focused day", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      const calendar = page.getByRole("dialog");
      const next = calendar.getByRole("button", { name: "Next month" });
      const previous = calendar.getByRole("button", { name: "Previous month" });
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      // Let Zag's opening `cellFocusFrame` settle so it does not reclaim focus right after Tab.
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      // From the day to the one month button that can be pressed in March.
      await tab();
      await expect.element(next).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/April 2026/);
      await expect.element(next).toBeDisabled();
      await expect.poll(focusedDay).toMatch(/April 10, 2026/);
      await previous.click();
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/March 2026/);
      await expect.element(previous).toBeDisabled();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await tab();
      expect(holdsFocus(calendar)).toBe(true);
    });

    test("moves past min or max stop at them", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 20, 2026/);
      await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
    });

    test("with nothing chosen, each opening starts on today, held between min and max", async () => {
      await onDay(new Date(2026, 10, 14, 12), async (setNow) => {
        await mount("date-picker");
        const review = dateField("Review date");
        const grid = page.getByRole("grid");
        await review.click();
        await expect.element(grid).toHaveAccessibleName(/April 2026/);
        await expect.poll(focusedDay).toMatch(/April 20, 2026/);
        await userEvent.keyboard("{Escape}");
        await expect.element(grid).not.toBeInTheDocument();
        setNow(new Date(2026, 0, 2, 12));
        await review.click();
        await expect.element(grid).toHaveAccessibleName(/March 2026/);
        await expect.poll(focusedDay).toMatch(/March 5, 2026/);
        await userEvent.keyboard("{Escape}");
        await expect.element(grid).not.toBeInTheDocument();
        setNow(new Date(2026, 2, 20, 12));
        await review.click();
        await expect.poll(focusedDay).toMatch(/March 20, 2026/);
        await expect
          .element(page.getByRole("gridcell", { name: "March 20, 2026", exact: false }))
          .toHaveAttribute("aria-current", "date");
      });
    });

    // behavior: DatePicker.keepsUnavailableDays
    test("a day that is unavailable cannot be chosen by a press or a key", async () => {
      await mount("unavailable-days");
      const due = dateField("Due");
      const field = due.element();
      const calendar = page.getByRole("dialog");
      const inCalendar = (role: "button" | "gridcell", name: string) =>
        calendar.getByRole(role, { name, exact: false });
      await due.click();
      await expect
        .element(inCalendar("gridcell", "March 18, 2026"))
        .toHaveAttribute("aria-disabled", "true");
      // Forced: without it, the click waits for the day to take presses.
      await inCalendar("button", "March 18, 2026").click({ force: true });
      await expect.poll(focusedDay).toMatch(/March 1[78], 2026/);
      await userEvent.keyboard("{Home}");
      await expect.poll(focusedDay).toMatch(/March 1, 2026/);
      await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}{ArrowRight}{ArrowRight}");
      await expect.poll(focusedDay).toMatch(/March 18, 2026/);
      await userEvent.keyboard("{Enter}");
      await expect.element(calendar).toBeVisible();
      expect(field.textContent).toContain("Mar 17, 2026");
      await inCalendar("button", "March 19, 2026").click();
      await expect.element(due).toHaveTextContent("Mar 19, 2026");
    });
  });
}
