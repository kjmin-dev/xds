import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { CONFIRM, QUESTION } from "../scenarios/dialog.ts";
import { hiddenFromAssistiveTechnology, holdsFocus, tab, wait } from "./helpers.ts";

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
  });
}
