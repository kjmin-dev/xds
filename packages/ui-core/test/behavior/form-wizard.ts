import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeFormWizard(mount: Mount) {
  describe("FormWizard", () => {
    test("goes through its steps, says where it is, and completes", async () => {
      await mount("form-wizard");
      const wizard = page.getByRole("region", { name: "Setup", exact: true });
      const progress = wizard.getByRole("status");
      const step = () =>
        wizard.element().querySelector('[aria-current="step"]')?.textContent.trim();
      await expect.element(progress).toHaveTextContent("Step 1 of 3");
      await expect.element(wizard.getByRole("button", { name: "Back" })).toBeDisabled();
      await wizard.getByRole("button", { name: "Next" }).click();
      await expect.element(progress).toHaveTextContent("Step 2 of 3");
      // The optional step says so, whether or not it is the current one.
      expect(step()).toMatch(/Team\s*Optional/);
      await wizard.getByRole("button", { name: "Next" }).click();
      await expect.element(progress).toHaveTextContent("Step 3 of 3");
      expect(step()).toMatch(/Confirm$/);
      await expect.element(wizard.getByText("Optional")).toBeVisible();
      await wizard.getByRole("button", { name: "Complete" }).click();
      await expect.element(page.getByRole("status", { name: "Done" })).toHaveTextContent("true");
    });

    test("the keyboard keeps its place as a step renames or disables the button it is on", async () => {
      await mount("form-wizard");
      const wizard = page.getByRole("region", { name: "Setup", exact: true });
      const button = (name: string) => wizard.getByRole("button", { name });
      (button("Next").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Next")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Complete")).toHaveFocus();
      (button("Back").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Back")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(button("Back")).toBeDisabled();
      await expect.element(button("Next")).toHaveFocus();
    });

    test("takes its words from the closest Labels, and holds a step that cannot be left", async () => {
      await mount("form-wizard");
      const korean = page.getByRole("region", { name: "Korean setup" });
      expect(korean.element().textContent).not.toMatch(/Step|Next|Back|Optional/);
      const blocked = page.getByRole("region", { name: "Blocked" });
      const next = blocked.getByRole("button", { name: "Next" });
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
    });

    test("Next keeps the focus at a step that cannot be left yet, and does nothing", async () => {
      await mount("form-wizard");
      const wizard = page.getByRole("region", { name: "Checked" });
      const next = wizard.getByRole("button", { name: "Next" });
      (next.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(wizard.getByRole("status")).toHaveTextContent("Step 2 of 3");
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      await expect.element(next).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(wizard.getByRole("status")).toHaveTextContent("Step 2 of 3");
    });
  });
}
