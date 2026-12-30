import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { GROUPED_COUNT } from "../scenarios/long-groups.ts";
import { holdsFocus, isFocused, selectField } from "./helpers.ts";

export function describeLongGroups(mount: Mount) {
  describe("A list of very many options in groups", () => {
    const list = () => page.getByRole("listbox");
    const stop = (index: number) =>
      list().getByRole("option", { name: `Stop ${String(index).padStart(4, "0")}`, exact: true });
    const group = (name: string) => list().getByRole("group", { name, exact: true });
    /** The name written over a group. */
    const written = (name: string) => list().getByText(name, { exact: true });

    /** Whether the element is all in view in the surface that scrolls. */
    const inView = (element: Element) => {
      const surface = element.closest('[class*="__content"]');
      if (!surface) return false;
      const row = element.getBoundingClientRect();
      const view = surface.getBoundingClientRect();
      return row.top >= view.top - 1 && row.bottom <= view.bottom + 1;
    };

    /** How far each drawn row is from the one before it: nothing is between them or over them. */
    const gaps = () => {
      const rows = [
        ...list().element().querySelectorAll('[class*="__group-label"], [role="option"]'),
      ].map((row) => row.getBoundingClientRect());
      return rows.slice(1).map((row, index) => Math.round(row.top - (rows[index]?.bottom ?? 0)));
    };

    const openSelect = async () => {
      await mount("long-groups");
      await selectField("Halt").click();
      await expect.element(list()).toBeVisible();
      await expect.poll(() => holdsFocus(list())).toBe(true);
    };

    test("writes the names over the groups, and counts the options alone", async () => {
      await openSelect();
      await expect.element(written("Line 01")).toBeVisible();
      await expect.element(group("Line 01")).toContainElement(stop(0).element());
      const any = list().getByRole("option", { name: "Any stop" });
      expect(any.element().closest('[role="group"]')).toBeNull();
      await expect.element(any).toHaveAttribute("aria-posinset", "1");
      await expect.element(stop(0)).toHaveAttribute("aria-posinset", "2");
      await expect.element(stop(0)).toHaveAttribute("aria-setsize", String(GROUPED_COUNT));
      await expect.poll(gaps).toEqual(gaps().map(() => 0));
      expect(list().getByRole("option").elements().length).toBeLessThan(120);
    });

    test("the keys reach the options past the names, which come into view with them", async () => {
      await openSelect();
      await userEvent.keyboard("{End}");
      const last = stop(GROUPED_COUNT - 2);
      await expect.poll(() => isFocused(last)).toBe(true);
      await expect.poll(() => inView(last.element())).toBe(true);
      // The name of its group is far above the view, and its group still has it.
      await expect.element(written("Line 12")).not.toBeInTheDocument();
      await expect.element(group("Line 12")).toContainElement(last.element());
      await userEvent.keyboard("{Home}");
      await expect
        .poll(() => isFocused(list().getByRole("option", { name: "Any stop" })))
        .toBe(true);
      // By pages, over the names between the lines.
      for (let page = 0; page < 12; page++) await userEvent.keyboard("{PageDown}");
      const at = () =>
        Number(
          document
            .querySelector('[role="option"][data-highlighted]')
            ?.getAttribute("aria-posinset"),
        );
      await expect.poll(at).toBeGreaterThan(100);
      await expect
        .poll(() => {
          const row = document.querySelector('[role="option"][data-highlighted]');
          return row !== null && inView(row);
        })
        .toBe(true);
    });

    test("a combobox keeps the names as typing narrows it, and offers to create one last", async () => {
      await mount("long-groups");
      const place = page.getByRole("combobox", { name: "Place" });
      await place.fill("stop 119");
      // Stops 1190 to 1199, the last ten of the last line.
      await expect.element(written("Line 12")).toBeVisible();
      await expect.element(group("Line 12")).toContainElement(stop(1190).element());
      await expect.element(stop(1190)).toHaveAttribute("aria-setsize", "11");
      await expect.poll(() => isFocused(stop(1190))).toBe(true);
      await userEvent.keyboard("{ArrowUp}");
      const create = list().getByRole("option", { name: 'Create "stop 119"' });
      await expect.poll(() => isFocused(create)).toBe(true);
      await expect.element(create).toHaveAttribute("aria-posinset", "11");
      expect(create.element().closest('[role="group"]')).toBeNull();
      // Down again to the first, whose group's name comes with it.
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => inView(written("Line 12").element())).toBe(true);
    });
  });
}
