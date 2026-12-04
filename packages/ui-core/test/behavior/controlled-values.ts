import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { KEPT, KEPT_NOTES } from "../scenarios/controlled.ts";

export function describeControlledValues(mount: Mount) {
  // A field or a switch is controlled: it shows the value its owner gives it, so one whose owner
  // does not take a change goes on showing the old value. A native input changes on its own, and
  // a framework that writes the value only when it changes leaves the edit there.
  describe("Controlled values", () => {
    test("a field shows what is typed into it once its owner takes it", async () => {
      await mount("controlled");
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await userEvent.keyboard("ada@example.com");
      await expect.element(email).toHaveValue("ada@example.com");
    });

    test("a control whose owner keeps its value goes on showing that value", async () => {
      await mount("controlled");
      const name = page.getByRole("textbox", { name: "Project name" });
      await name.click();
      await userEvent.keyboard(" draft");
      await expect.element(name).toHaveValue(KEPT);
      const off = page.getByRole("switch", { name: "Off" });
      await page.getByText("Off").click();
      await expect.element(off).not.toBeChecked();
      await userEvent.keyboard(" ");
      await expect.element(off).not.toBeChecked();
    });

    // A reset sets each field to its default value: the `value` attribute of an input, the
    // text of a text area, the `checked` attribute of a checkbox or a radio. A library that
    // writes only the value leaves them empty, and a reset would clear the fields without
    // telling their owners. (React writes the `checked` attribute only at first, so a control
    // changed since then goes back to its first state; these controls do not change.)
    test("a form's reset leaves each control showing the value its owner gives it", async () => {
      await mount("controlled");
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await userEvent.keyboard("ada@example.com");
      await expect.element(email).toHaveValue("ada@example.com");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(email).toHaveValue("ada@example.com");
      await expect.element(page.getByRole("textbox", { name: "Project name" })).toHaveValue(KEPT);
      await expect.element(page.getByRole("textbox", { name: "Notes" })).toHaveValue(KEPT_NOTES);
      await expect.element(page.getByRole("switch", { name: "Off" })).not.toBeChecked();
      await expect.element(page.getByRole("checkbox", { name: "On" })).toBeChecked();
      await expect.element(page.getByRole("radio", { name: "Express" })).toBeChecked();
    });
  });
}
