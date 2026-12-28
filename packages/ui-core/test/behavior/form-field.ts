import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeFormField(mount: Mount) {
  describe("FormField", () => {
    // behavior: FormField.describesControl
    test("its label, help and error are those of the control in it", async () => {
      await mount("form-field");
      const id = page.getByRole("textbox", { name: "Tax ID" });
      await expect.element(id).toHaveAccessibleDescription("On your invoices");
      await expect.element(id).toHaveAttribute("aria-required", "true");
      await expect.element(id).not.toHaveAttribute("aria-invalid");

      await page.getByRole("button", { name: "Fail" }).click();
      await expect.element(id).toHaveAccessibleDescription("Not a tax ID");
      await expect.element(id).toHaveAttribute("aria-invalid", "true");
      await page.getByRole("button", { name: "Pass" }).click();
      await expect.element(id).toHaveAccessibleDescription("On your invoices");
      await expect.element(id).not.toHaveAttribute("aria-invalid");
    });

    test("without htmlFor its label still names the control", async () => {
      await mount("form-field");
      const notes = page.getByRole("textbox", { name: "Notes" });
      await expect.element(notes).toHaveAccessibleDescription("For your team");
      await expect.element(notes).not.toHaveAttribute("aria-required");
    });

    test("a control keeps the name and the description of its own", async () => {
      await mount("form-field");
      const email = page.getByRole("textbox", { name: "Email" });
      await expect.element(email).toHaveAccessibleDescription("Of the owner We answer in a day");
      const choose = page.getByRole("button", { name: "Choose a file" });
      await expect.element(choose).toHaveAccessibleDescription("Up to 2 MB");
      await expect.element(choose).not.toHaveAttribute("aria-required");
    });
  });
}
