import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeLongLists(mount: Mount) {
  describe("Long lists", () => {
    /** The row that is highlighted, once it is all in view in the surface that scrolls. */
    const shown = () => {
      const row = document.querySelector("[data-highlighted]");
      const surface = document.querySelector('[class*="__content"][data-state="open"]');
      if (!row || !surface) return undefined;
      const { top, bottom } = row.getBoundingClientRect();
      const frame = surface.getBoundingClientRect();
      return top >= frame.top - 1 && bottom <= frame.bottom + 1
        ? row.textContent?.trim()
        : undefined;
    };

    test.each([
      { name: "Select", field: /Room$/, first: "Room 1", last: "Room 80" },
      { name: "TimePicker", field: /Start$/, first: "12:00 AM", last: "11:30 PM" },
    ])("$name opens at the option that is chosen, and follows the keys", async (list) => {
      await mount("long-lists");
      await page.getByRole("button", { name: list.field }).click();
      await expect.poll(shown).toBe(list.last);
      // The list takes the focus a moment after it is drawn, and the keys with it.
      await expect.poll(() => document.activeElement?.getAttribute("role")).toBe("listbox");
      await userEvent.keyboard("{Home}");
      await expect.poll(shown).toBe(list.first);
      await userEvent.keyboard("{End}");
      await expect.poll(shown).toBe(list.last);
    });

    test("Combobox opens at the option that is chosen, and follows the keys", async () => {
      await mount("long-lists");
      await page.getByRole("combobox", { name: "Search rooms" }).click();
      await expect.poll(shown).toBe("Room 80");
      // The keys go around from the last row to the first, and back.
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(shown).toBe("Room 1");
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(shown).toBe("Room 80");
    });
  });
}
