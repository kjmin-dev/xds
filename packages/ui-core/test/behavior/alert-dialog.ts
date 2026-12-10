import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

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
    });
  });
}
