import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeToggleGroup(mount: Mount) {
  describe("ToggleGroup", () => {
    test("supports multiple selection in stable order, disabled items, and roving focus", async () => {
      await mount("toggle-group");
      const group = page.getByRole("group", { name: "Formatting" });
      const bold = group.getByRole("button", { name: "Bold" });
      const italic = group.getByRole("button", { name: "Italic" });
      const strike = group.getByRole("button", { name: "Strikethrough" });
      const underline = group.getByRole("button", { name: "Underline" });

      await expect.element(bold).toHaveAttribute("aria-pressed", "true");
      await expect.element(italic).toHaveAttribute("aria-pressed", "false");
      await expect.element(strike).toBeDisabled();

      await underline.click();
      await expect.element(underline).toHaveAttribute("aria-pressed", "true");
      await italic.click();
      await expect
        .element(page.getByRole("status", { name: "Active formatting" }))
        .toHaveTextContent("bold,italic,underline");

      // Roving focus moves across enabled items with ArrowRight/ArrowLeft, skipping disabled items.
      (italic.element() as HTMLElement).focus();
      await expect.element(italic).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(underline).toHaveFocus();
      await userEvent.keyboard("{Home}");
      await expect.element(bold).toHaveFocus();

      const form = document.getElementById("toggle-form") as HTMLFormElement;
      expect(new FormData(form).getAll("format")).toEqual(["bold", "italic", "underline"]);
    });

    test("single mode allows deselecting all, respects Defaults, and form reset restores only uncontrolled state", async () => {
      await mount("toggle-group");
      const viewGroup = page.getByRole("group", { name: "View mode" });
      const list = viewGroup.getByRole("button", { name: "List" });
      const grid = viewGroup.getByRole("button", { name: "Grid" });

      await expect.element(list).toHaveAttribute("aria-pressed", "true");
      await grid.click();
      await expect.element(grid).toHaveAttribute("aria-pressed", "true");
      await expect.element(list).toHaveAttribute("aria-pressed", "false");
      // Pressing active item in single mode deselects it.
      await grid.click();
      await expect.element(grid).toHaveAttribute("aria-pressed", "false");
      await expect.element(page.getByRole("status", { name: "Active view" })).toHaveTextContent("");

      // Uncontrolled group resets with its form while controlled group keeps its state.
      const ownGroup = page.getByRole("group", { name: "Own view" });
      const ownGrid = ownGroup.getByRole("button", { name: "Grid" });
      const ownList = ownGroup.getByRole("button", { name: "List" });
      await ownGrid.click();
      await expect.element(ownGrid).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(ownList).toHaveAttribute("aria-pressed", "true");
      await expect.element(ownGrid).toHaveAttribute("aria-pressed", "false");

      const defaulted = page.getByRole("group", { name: "Defaulted group" });
      expect(defaulted.element().getAttribute("data-size")).toBe("sm");
    });
  });
}
