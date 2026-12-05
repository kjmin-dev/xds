import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { SIZE_ERROR } from "../scenarios/radio-group.ts";
import { tab } from "./helpers.ts";

export function describeRadioGroup(mount: Mount) {
  describe("RadioGroup", () => {
    test("the group is named by its legend and the chosen option is checked", async () => {
      await mount("radio-group");
      const delivery = page.getByRole("radiogroup", { name: "Delivery" });
      await expect.element(delivery).toBeVisible();
      await expect.element(delivery.getByRole("radio", { name: "Standard" })).toBeChecked();
      await expect.element(delivery.getByRole("radio", { name: "Express" })).not.toBeChecked();
    });

    test("the arrow keys move the choice", async () => {
      await mount("radio-group");
      const radio = (name: string) => page.getByRole("radio", { name });
      await tab();
      await expect.element(radio("Standard")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(radio("Express")).toHaveFocus();
      await expect.element(radio("Express")).toBeChecked();
      await expect.element(radio("Standard")).not.toBeChecked();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(radio("Pick up in a store")).toBeChecked();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(radio("Express")).toBeChecked();
    });

    test("Tab leaves the group in one step, and a choice clears the error", async () => {
      await mount("radio-group");
      await expect.element(page.getByText(SIZE_ERROR)).toBeVisible();
      await tab();
      await tab();
      const small = page.getByRole("radio", { name: "Small" });
      await expect.element(small).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(small).toBeChecked();
      await expect.element(page.getByText(SIZE_ERROR)).not.toBeInTheDocument();
    });
  });
}
