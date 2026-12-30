import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { CHECKBOX_DASH, CHECKBOX_MARK } from "../../src/checkbox.ts";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeSwitchAndCheckbox(mount: Mount) {
  describe("Switch and Checkbox", () => {
    test("a press on the label toggles the control", async () => {
      await mount("selection");
      const notifications = page.getByRole("switch", { name: "Notifications" });
      const remember = page.getByRole("checkbox", { name: "Remember me" });
      await expect.element(notifications).toBeChecked();
      await page.getByText("Notifications").click();
      await expect.element(notifications).not.toBeChecked();
      await expect.element(remember).toBeChecked();
      await page.getByText("Remember me").click();
      await expect.element(remember).not.toBeChecked();
    });

    test("Space toggles the focused control, and Tab passes over a disabled one", async () => {
      await mount("selection");
      const notifications = page.getByRole("switch", { name: "Notifications" });
      const remember = page.getByRole("checkbox", { name: "Remember me" });
      await tab();
      await expect.element(notifications).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(notifications).not.toBeChecked();
      await tab();
      await expect.element(remember).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(remember).not.toBeChecked();
    });

    // behavior: Checkbox.showsMixed
    test("an indeterminate checkbox is mixed and shows a dash until the app clears it", async () => {
      await mount("indeterminate");
      const all = page.getByRole("checkbox", { name: "All", exact: true });
      const email = page.getByRole("checkbox", { name: "Email" });
      const texts = page.getByRole("checkbox", { name: "Text messages" });
      const mark = (box: Locator) =>
        box.element().closest("label")?.querySelector("svg path")?.getAttribute("d");
      await expect.element(all).toBePartiallyChecked();
      expect(mark(all)).toBe(CHECKBOX_DASH);
      // The input is hidden under its box, so a person presses the label, or the box.
      await page.getByText("All", { exact: true }).click();
      await expect.element(all).toBeChecked();
      await expect.element(all).not.toBePartiallyChecked();
      expect(mark(all)).toBe(CHECKBOX_MARK);
      await expect.element(email).toBeChecked();
      await expect.element(texts).toBeChecked();
      await page.getByText("Email").click();
      await expect.element(all).toBePartiallyChecked();
      await expect.element(all).not.toBeChecked();
      // From the keyboard too: Space checks the whole group.
      all.element().focus();
      await userEvent.keyboard(" ");
      await expect.element(email).toBeChecked();
      await expect.element(all).not.toBePartiallyChecked();
    });

    test("a checkbox stays mixed while the app keeps it so", async () => {
      await mount("indeterminate");
      const kept = page.getByRole("checkbox", { name: "Kept" });
      await expect.element(kept).toBePartiallyChecked();
      await page.getByText("Kept").click();
      await expect.element(kept).toBePartiallyChecked();
      await expect.element(kept).not.toBeChecked();
    });

    test("a disabled control keeps its state", async () => {
      await mount("selection");
      const locked = page.getByRole("switch", { name: "Locked" });
      await expect.element(locked).toBeDisabled();
      // Forced: without it, the click waits for the control to become enabled.
      await page.getByText("Locked").click({ force: true });
      await expect.element(locked).toBeChecked();
      await expect.element(page.getByRole("checkbox", { name: "Unchecked" })).toBeDisabled();
    });
  });
}
