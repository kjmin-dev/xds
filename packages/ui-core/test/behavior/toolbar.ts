import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { MAC_WEBKIT, tab } from "./helpers.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const find = () => page.getByRole("textbox", { name: "Find" });
const focus = (locator: Locator) => (locator.element() as HTMLElement).focus();

/** The names of the controls of the toolbar that the Tab key stops at. */
const stops = () =>
  [
    ...page
      .getByRole("toolbar", { name: "Editor" })
      .element()
      .querySelectorAll<HTMLElement>("button, input"),
  ]
    .filter((control) => control.tabIndex >= 0 && !control.matches(":disabled"))
    .map((control) => control.textContent?.trim() || "Find");

export function describeToolbar(mount: Mount) {
  describe("Toolbar", () => {
    // behavior: Toolbar.hasOneTabStop
    test("is one stop of the Tab key, the control focused last", async () => {
      await mount("toolbar");
      expect(stops()).toEqual(["Cut"]);
      focus(button("Before"));
      await tab();
      await expect.element(button("Cut")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(button("Paste")).toHaveFocus();
      await tab();
      await expect.element(button("After")).toHaveFocus();
      await tab({ shift: true });
      await expect.element(button("Paste")).toHaveFocus();
      await tab({ shift: true });
      await expect.element(button("Before")).toHaveFocus();
    });

    test("stays one stop as controls come, are pressed and are disabled", async () => {
      await mount("toolbar");
      await button("Add a control").click();
      await expect.element(button("Extra")).toBeVisible();
      await expect.poll(stops).toEqual(["Cut"]);
      // The control that has the stop is disabled, and the one after it takes the stop.
      await button("Lock Cut").click();
      await expect.element(button("Cut")).toBeDisabled();
      await expect.poll(stops).toEqual(["Paste"]);
      // The group moves its own tab stop with a press; the toolbar still has one.
      await button("Bold").click();
      await expect.element(button("Bold")).toHaveAttribute("aria-pressed", "true");
      focus(button("Bold"));
      await expect.poll(stops).toEqual(["Bold"]);
      focus(button("Extra"));
      await expect.poll(stops).toEqual(["Extra"]);
    });

    // behavior: Toolbar.movesWithArrows
    test("the arrow keys, Home and End move between the enabled controls", async () => {
      await mount("toolbar");
      focus(button("Cut"));
      // Past the disabled one, and through the items of a group and out of it.
      for (const name of ["Paste", "Bold", "Italic"]) {
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(button(name)).toHaveFocus();
      }
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(find()).toHaveFocus();
      focus(button("Cut"));
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(find()).toHaveFocus();
      focus(button("Paste"));
      await userEvent.keyboard("{Home}");
      await expect.element(button("Cut")).toHaveFocus();
      await userEvent.keyboard("{End}");
      await expect.element(find()).toHaveFocus();
    });

    test("a text field keeps the keys that move its caret", async () => {
      await mount("toolbar");
      const input = find().element() as HTMLInputElement;
      input.focus();
      input.setSelectionRange(1, 1);
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(find()).toHaveFocus();
      expect(input.selectionStart).toBe(2);
      await userEvent.keyboard("{Home}");
      await expect.element(find()).toHaveFocus();
      // On a Mac, Home scrolls in Safari and moves no caret: it is only left to the field there.
      if (MAC_WEBKIT) input.setSelectionRange(0, 0);
      expect(input.selectionStart).toBe(0);
      // At the start Left moves no caret, and goes on to the control before.
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(button("Italic")).toHaveFocus();
    });

    test("the arrow keys are mirrored from right to left", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("toolbar");
        focus(button("Cut"));
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(button("Paste")).toHaveFocus();
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(button("Cut")).toHaveFocus();
      } finally {
        document.documentElement.dir = previous;
      }
    });

    test("a vertical one moves with Up and Down", async () => {
      await mount("toolbar");
      await expect
        .element(page.getByRole("toolbar", { name: "Canvas" }))
        .toHaveAttribute("aria-orientation", "vertical");
      focus(button("Move"));
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(button("Move")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(button("Draw")).toHaveFocus();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(button("Move")).toHaveFocus();
    });
  });
}
