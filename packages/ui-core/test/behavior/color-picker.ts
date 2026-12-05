import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";
export function describeColorPicker(mount: Mount) {
  describe("ColorPicker", () => {
    test("retains the chosen hue even when a controlled gray has zero saturation", async () => {
      await mount("color-picker");
      await page.getByRole("button", { name: "Gray", exact: true }).click();
      const panel = page.getByRole("dialog", { name: "Gray" });
      const hue = panel.getByRole("slider", { name: "Hue", exact: true });
      // The popup moves focus on its first frame. Start from that keyboard stop.
      const area = panel.getByRole("slider", { name: "Color area" });
      await expect.element(area).toHaveFocus();
      await tab();
      await expect.element(hue).toHaveFocus();
      await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
      await expect.element(hue).toHaveAttribute("aria-valuenow", "10");
      await tab({ shift: true });
      await expect.element(area).toHaveFocus();
      await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
      await expect.element(hue).toHaveAttribute("aria-valuenow", "10");
    });
    test("normalizes swatches and hex input, restores invalid edits and submits sRGB", async () => {
      await mount("color-picker");
      const form = document.getElementById("color-form") as HTMLFormElement;
      const value = () => new FormData(form).get("accent");
      expect(value()).toBe("#AABBCC");
      const button = page.getByRole("button", { name: "Accent", exact: true });
      await button.click();
      const panel = page.getByRole("dialog", { name: "Accent" });
      await expect.element(panel).toBeVisible();
      await panel.getByRole("button", { name: "#33CC66" }).click();
      await expect.poll(value).toBe("#33CC66");
      const field = panel.getByRole("textbox", { name: "Hex color" });
      await field.fill("#f90");
      await userEvent.keyboard("{Enter}");
      await expect.poll(value).toBe("#FF9900");
      await expect
        .element(page.getByRole("status", { name: "Committed" }))
        .toHaveTextContent("#FF9900");
      await field.fill("#fff000ff");
      await userEvent.keyboard("{Enter}");
      await expect.element(field).toHaveValue("#FF9900");
      const area = panel.getByRole("slider", { name: "Color area" });
      (area.element() as HTMLElement).focus();
      await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
      await expect.poll(value).not.toBe("#FF9900");
      await userEvent.keyboard("{Escape}");
      await expect.element(panel).not.toBeInTheDocument();
      await expect.element(button).toHaveFocus();
      form.reset();
      await expect.poll(value).toBe("#AABBCC");
    });
  });
}
