import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { CONFIRM, QUESTION } from "../scenarios/dialog.ts";
import { hiddenFromAssistiveTechnology, holdsFocus, pressOutside, tab, wait } from "./helpers.ts";

export function describeDialog(mount: Mount) {
  describe("Dialog", () => {
    test("focus moves in and stays in, and Escape closes it and returns focus", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Delete the report" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: CONFIRM.title });
      await expect.element(dialog).toBeVisible();
      await expect.element(dialog).toHaveAttribute("aria-modal", "true");
      await expect.element(dialog).toHaveAccessibleDescription(CONFIRM.description);
      await expect.poll(() => holdsFocus(dialog)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await tab();
        expect(holdsFocus(dialog)).toBe(true);
      }
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    test("the page behind is hidden from assistive technology while it is open", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Delete the report" });
      const ask = page.getByRole("button", { name: "Ask" });
      const behind = ask.element();
      await opener.click();
      await expect.element(page.getByRole("dialog")).toBeVisible();
      await expect.poll(() => hiddenFromAssistiveTechnology(behind)).toBe(true);
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect.poll(() => hiddenFromAssistiveTechnology(ask.element())).toBe(false);
      await expect.element(opener).toHaveFocus();
    });

    test("a dialog that is not dismissible ignores Escape and closes on its action", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Ask" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: QUESTION.title });
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await wait(100);
      await expect.element(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Keep" }).click();
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    // behavior: Dialog.startsInField
    // behavior: Dialog.staysOnPressOutside
    test("a field that takes the focus keeps it, and a press outside can leave it open", async () => {
      await mount("dialog-focus");
      const opener = page.getByRole("button", { name: "Rename" });
      opener.element().focus();
      await userEvent.keyboard("{Enter}");
      const dialog = page.getByRole("dialog", { name: "Rename the report" });
      const name = page.getByRole("textbox", { name: "Name" });
      await expect.element(name).toHaveFocus();
      // Zag moves the focus a frame after the dialog is drawn.
      await wait(100);
      await expect.element(name).toHaveFocus();
      await userEvent.keyboard("Q3");
      await pressOutside();
      await wait(100);
      await expect.element(dialog).toBeVisible();
      await expect.element(name).toHaveValue("Q3");
      await expect.element(name).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    // behavior: Drawer.startsInField
    // behavior: Drawer.staysOnPressOutside
    // behavior: Drawer.returnsFocusWhereAsked
    test("so it is in a drawer, which can say where the focus goes as it closes", async () => {
      await mount("dialog-focus");
      await page.getByRole("button", { name: "Filter" }).click();
      const drawer = page.getByRole("dialog", { name: "Filters" });
      await expect.element(page.getByRole("textbox", { name: "Owner" })).toHaveFocus();
      await pressOutside();
      await wait(100);
      await expect.element(drawer).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(drawer).not.toBeInTheDocument();
      await expect.element(page.getByRole("button", { name: "Delete the second" })).toHaveFocus();
    });

    // behavior: AlertDialog.returnsFocusWhereAsked
    test("a question that takes away the button that asked it leaves the focus where asked", async () => {
      await mount("dialog-focus");
      const first = page.getByRole("button", { name: "Delete the first" });
      await first.click();
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect.element(first).not.toBeInTheDocument();
      await expect.element(page.getByRole("button", { name: "Delete the second" })).toHaveFocus();
    });
  });
}
