import { describe, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { holdsFocus, tab, wait } from "./helpers.ts";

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

    test("one that the pointer opened stays as the page scrolls, on the control still", async () => {
      await mount("tooltip");
      document.body.style.minHeight = "300vh";
      await page.getByRole("button", { name: "Search" }).hover();
      const control = page.getByRole("button", { name: "Export" });
      await control.hover();
      const tooltip = page.getByRole("tooltip", { name: "Export as a spreadsheet" });
      await expect.element(tooltip, { timeout: 3000 }).toBeVisible();
      const gap = () =>
        tooltip.element().getBoundingClientRect().top -
        control.element().getBoundingClientRect().top;
      // It is where it stays once it has come in.
      await wait(300);
      const before = gap();
      window.scrollTo(0, 4);
      await wait(300);
      await expect.element(tooltip).toBeVisible();
      expect(Math.abs(gap() - before)).toBeLessThan(1.5);
      document.body.style.minHeight = "";
    });

    test("in a dialog, Escape hides it first and closes the dialog next", async () => {
      await mount("tooltip-dialog");
      await page.getByRole("button", { name: "Edit" }).click();
      const dialog = page.getByRole("dialog", { name: "Edit the note" });
      await expect.poll(() => holdsFocus(dialog)).toBe(true);
      await tab();
      await expect.element(page.getByRole("button", { name: "Bold" })).toHaveFocus();
      const tooltip = page.getByRole("tooltip");
      await expect.element(tooltip).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(tooltip).not.toBeInTheDocument();
      await wait(300);
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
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

    test("a control that comes under a resting pointer leaves the tooltip to the focused one", async () => {
      await mount("tooltip");
      const search = page.getByRole("button", { name: "Search" });
      const terms = page.getByRole("link", { name: "Terms", exact: true });
      const { x, y, width, height } = search.element().getBoundingClientRect();
      // The page starts lower, so that nothing is under the pointer before it comes up again.
      document.body.style.paddingTop = "200px";
      onTestFinished(() => void (document.body.style.paddingTop = ""));
      await userEvent.hover(document.documentElement, {
        position: { x: x + width / 2, y: y + height / 2 },
      });
      const over = vi.fn<() => void>();
      search.element().addEventListener("pointerover", over);
      await tab();
      await tab();
      await tab();
      await expect.element(terms).toHaveAccessibleDescription("Opens the terms of use");
      expect(over).not.toHaveBeenCalled();
      document.body.style.paddingTop = "";
      await expect.poll(() => over.mock.calls.length).toBeGreaterThan(0);
      await wait(100);
      await expect.element(terms).toHaveAccessibleDescription("Opens the terms of use");
      await expect.element(page.getByRole("tooltip")).toHaveTextContent("Opens the terms of use");
      // Once the person moves it there, it shows what that control is.
      await search.hover({ position: { x: 4, y: 4 } });
      await expect.element(page.getByRole("tooltip")).toHaveTextContent("Search⌘K");
    });
  });
}
