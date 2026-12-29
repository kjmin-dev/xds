import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import {
  fromTheApp,
  hiddenFromAssistiveTechnology,
  holdsFocus,
  pressAsInSafari,
  tab,
  takesPress,
  wait,
} from "./helpers.ts";

export function describeAlertDialog(mount: Mount) {
  describe("AlertDialog", () => {
    test("opens as alertdialog, focuses cancel, ignores scrim, and handles Escape/confirm", async () => {
      await mount("alert-dialog");
      await page.getByRole("button", { name: "Open alert" }).click();
      const dialog = page.getByRole("alertdialog", { name: "Delete project?" });
      await expect.element(dialog).toBeVisible();
      await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();

      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByText("Cancelled")).toBeVisible();

      await page.getByRole("button", { name: "Open alert" }).click();
      await page.getByRole("button", { name: "Delete" }).click();
      await expect.element(page.getByText("Confirmed")).toBeVisible();

      // Closed, it leaves Escape to the page.
      expect(
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        ),
      ).toBe(true);
      await expect.element(page.getByText("Confirmed")).toBeVisible();
    });

    // behavior: AlertDialog.holdsFocus
    test("keeps the focus inside, and gives it back as it closes", async () => {
      await mount("alert-dialog");
      const opener = page.getByRole("button", { name: "Open alert" });
      const behind = opener.element();
      await opener.click();
      const dialog = page.getByRole("alertdialog", { name: "Delete project?" });
      await expect.element(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus();
      await expect.element(dialog).toHaveAttribute("aria-modal", "true");
      await expect.element(dialog).toHaveAccessibleDescription("This cannot be undone.");
      await expect.poll(() => hiddenFromAssistiveTechnology(behind)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await tab();
        expect(holdsFocus(dialog)).toBe(true);
      }
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();

      await opener.click();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    // behavior: AlertDialog.holdsFocus
    test("an app that draws again leaves the focus on the button it is on", async () => {
      await mount("alert-dialog");
      await page.getByRole("button", { name: "Open alert" }).click();
      const confirm = page.getByRole("button", { name: "Delete" });
      await expect.element(page.getByRole("button", { name: "Cancel" })).toHaveFocus();
      await tab();
      await expect.element(confirm).toHaveFocus();
      fromTheApp("Draw again");
      await expect.poll(() => document.body.textContent).toContain("Drawn again: 1");
      await wait(100);
      await expect.element(confirm).toHaveFocus();
    });

    test("a press on the scrim leaves it open, with the focus in it", async () => {
      await mount("alert-dialog");
      await page.getByRole("button", { name: "Open alert" }).click();
      const cancel = page.getByRole("button", { name: "Cancel" });
      await expect.element(cancel).toHaveFocus();
      await userEvent.click(document.documentElement, { position: { x: 4, y: 4 }, force: true });
      await wait(100);
      await expect.element(cancel).toHaveFocus();
      await expect.element(page.getByText("Idle")).toBeInTheDocument();
    });

    // behavior: AlertDialog.answersOverDialog
    test("over a dialog it is on top, and Escape and its buttons leave the dialog", async () => {
      await mount("alert-dialog");
      const opener = page.getByRole("button", { name: "Edit project" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "Project settings" });
      const discard = page.getByRole("button", { name: "Discard", exact: true });
      await expect.poll(() => holdsFocus(dialog)).toBe(true);
      const under = dialog.element();
      await discard.click();
      const alert = page.getByRole("alertdialog", { name: "Discard changes?" });
      const keep = alert.getByRole("button", { name: "Keep editing" });
      await expect.element(keep).toHaveFocus();
      expect(takesPress(keep.element())).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(alert).not.toBeInTheDocument();
      // A dialog that closes is still seen for a moment.
      await wait(300);
      expect(under.isConnected).toBe(true);
      await expect.element(discard).toHaveFocus();

      await discard.click();
      await expect.element(keep).toHaveFocus();
      await keep.click();
      await expect.element(alert).not.toBeInTheDocument();
      await wait(300);
      expect(under.isConnected).toBe(true);
      await expect.element(discard).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    // behavior: AlertDialog.holdsFocus
    test("over a dialog the focus returns to the button pressed, which had none in Safari", async () => {
      await mount("alert-dialog");
      await page.getByRole("button", { name: "Edit project" }).click();
      const dialog = page.getByRole("dialog", { name: "Project settings" });
      const discard = page.getByRole("button", { name: "Discard", exact: true });
      await expect.element(dialog).toHaveFocus();
      await pressAsInSafari(discard);
      const alert = page.getByRole("alertdialog", { name: "Discard changes?" });
      await expect.element(alert.getByRole("button", { name: "Keep editing" })).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(alert).not.toBeInTheDocument();
      await expect.element(discard).toHaveFocus();
    });

    // behavior: AlertDialog.waitsWhileLoading
    test("while it loads nothing answers, and the focus stays on the button pressed", async () => {
      await mount("alert-dialog");
      await page.getByRole("button", { name: "Edit project" }).click();
      const discard = page.getByRole("button", { name: "Discard", exact: true });
      await discard.click();
      const alert = page.getByRole("alertdialog", { name: "Discard changes?" });
      const confirm = alert.getByRole("button", { name: "Discard all" });
      const keep = alert.getByRole("button", { name: "Keep editing" });
      await expect.element(keep).toHaveFocus();
      await tab();
      await expect.element(confirm).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => document.body.textContent).toContain("Confirmed: 1");
      await wait(100);
      await expect.element(confirm).toHaveFocus();
      await expect.element(confirm).toHaveAttribute("aria-disabled", "true");
      await expect.element(keep).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("{Escape}");
      await tab();
      await userEvent.keyboard("{Enter}");
      await wait(300);
      await expect.element(alert).toBeVisible();
      expect(holdsFocus(alert)).toBe(true);
      expect(document.body.textContent).toContain("Confirmed: 1");

      fromTheApp("Fail to save");
      await expect.element(keep).not.toHaveAttribute("aria-disabled");
      expect(holdsFocus(alert)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(alert).not.toBeInTheDocument();
      await expect.element(discard).toHaveFocus();
    });
  });
}
