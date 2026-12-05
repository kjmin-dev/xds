import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
export function describeCheckboxGroup(mount: Mount) {
  describe("CheckboxGroup", () => {
    test("names the group, relates errors and reports options in stable order", async () => {
      await mount("checkbox-group");
      await expect
        .element(page.getByRole("group", { name: "Channels", exact: true }))
        .toHaveAccessibleDescription("Choose at least one channel");
      await expect
        .element(page.getByRole("checkbox", { name: "Alpha", exact: true }))
        .toHaveAccessibleDescription("First channel Choose at least one channel");
      await page.getByRole("checkbox", { name: "Beta", exact: true }).click();
      await page.getByRole("checkbox", { name: "Alpha", exact: true }).click();
      await expect
        .element(page.getByRole("status", { name: "Selected channels" }))
        .toHaveTextContent("a,b");
      const form = document.getElementById("choices-form") as HTMLFormElement;
      expect(new FormData(form).getAll("channels")).toEqual(["a", "b"]);
      await expect.element(page.getByRole("checkbox", { name: "Locked channel" })).toBeDisabled();
    });
    test("Space toggles a choice; reset restores only uncontrolled state", async () => {
      await mount("checkbox-group");
      const alpha = page.getByRole("checkbox", { name: "Alpha", exact: true });
      (alpha.element() as HTMLElement).focus();
      await userEvent.keyboard(" ");
      await expect.element(alpha).toBeChecked();
      await page.getByRole("checkbox", { name: "Extra" }).click();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(alpha).toBeChecked();
      await expect.element(page.getByRole("checkbox", { name: "Extra" })).toBeChecked();
      await page.getByRole("checkbox", { name: "Fixed", exact: true }).click();
      await expect
        .element(page.getByRole("checkbox", { name: "Fixed", exact: true }))
        .not.toBeChecked();
    });
  });
}
