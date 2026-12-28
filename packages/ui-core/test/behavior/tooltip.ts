import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab, wait } from "./helpers.ts";

export function describeTooltip(mount: Mount) {
  describe("Tooltip", () => {
    test("keyboard focus shows it at once, it describes the control, and Escape hides it", async () => {
      await mount("tooltip");
      const search = page.getByRole("button", { name: "Search" });
      await tab();
      await expect.element(search).toHaveFocus();
      const tooltip = page.getByRole("tooltip");
      await expect.element(tooltip).toBeVisible();
      await expect.element(tooltip).toMatchTextContent(/^Search\s*⌘K$/);
      await expect.element(search).toHaveAccessibleDescription(/Search/);
      await userEvent.keyboard("{Escape}");
      await expect.element(tooltip).not.toBeInTheDocument();
      await expect.element(search).toHaveFocus();
    });

    test("the pointer resting on the control shows it, and leaving hides it", async () => {
      await mount("tooltip");
      // A person's pointer crosses the page before it reaches a control, and a tooltip may
      // wait for the pointer to move before it shows for a hover.
      await page.getByRole("button", { name: "Search" }).hover();
      await page.getByRole("button", { name: "Export" }).hover();
      const tooltip = page.getByRole("tooltip", { name: "Export as a spreadsheet" });
      await expect.element(tooltip, { timeout: 3000 }).toBeVisible();
      await userEvent.unhover(page.getByRole("button", { name: "Export" }));
      await expect.element(tooltip).not.toBeInTheDocument();
    });

    // behavior: Tooltip.staysUnderPointer
    test("the pointer can go onto it, and it stays until the pointer leaves it too", async () => {
      await mount("tooltip");
      await page.getByRole("button", { name: "Search" }).hover();
      await page.getByRole("button", { name: "Export" }).hover();
      const tooltip = page.getByRole("tooltip", { name: "Export as a spreadsheet" });
      await expect.element(tooltip, { timeout: 3000 }).toBeVisible();
      await tooltip.hover();
      await wait(300);
      await expect.element(tooltip).toBeVisible();
      await userEvent.unhover(tooltip);
      await expect.element(tooltip).not.toBeInTheDocument();
    });

    // behavior: Tooltip.describesLinks
    test("it describes a link too, which keeps its own address and name", async () => {
      await mount("tooltip");
      const terms = page.getByRole("link", { name: "Terms", exact: true });
      await tab();
      await tab();
      await tab();
      await expect.element(terms).toHaveFocus();
      await expect.element(page.getByRole("tooltip")).toBeVisible();
      await expect.element(terms).toHaveAccessibleDescription("Opens the terms of use");
      await expect.element(terms).toHaveAttribute("href", "#terms");
    });
  });
}
