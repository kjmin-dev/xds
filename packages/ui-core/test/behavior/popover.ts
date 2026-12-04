import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describePopover(mount: Mount) {
  describe("Popover", () => {
    test("the trigger opens a dialog named by its title, and the focus moves into it", async () => {
      await mount("popover");
      const trigger = page.getByRole("button", { name: "Share", exact: true });
      await expect.element(trigger).toHaveAttribute("aria-haspopup", "dialog");
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      const popover = page.getByRole("dialog", { name: "Share the report" });
      await expect.element(popover).toBeVisible();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("Sharing.")).toBeVisible();
      // Not modal: the page behind stays in the accessibility tree.
      expect(popover.element().getAttribute("aria-modal")).not.toBe("true");
      await expect.poll(() => popover.element().contains(document.activeElement)).toBe(true);
      // The close button is named by the `close` label.
      await expect.element(popover.getByRole("button", { name: "Close" })).toBeVisible();
    });

    test("Escape, the close button and a press outside close it, and the focus goes back", async () => {
      await mount("popover");
      const trigger = page.getByRole("button", { name: "Share", exact: true });
      const dialog = () => page.getByRole("dialog");
      await trigger.click();
      await expect.element(dialog()).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
      await expect.element(page.getByText("Not sharing.")).toBeVisible();
      await trigger.click();
      await page.getByRole("button", { name: "Close" }).click();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
      await trigger.click();
      await expect.element(dialog()).toBeVisible();
      // A press on the page behind it, in a corner the popover does not reach.
      await userEvent.click(document.documentElement, {
        position: { x: window.innerWidth - 4, y: window.innerHeight - 4 },
      });
      await expect.element(dialog()).not.toBeInTheDocument();
      await trigger.click();
      await page.getByRole("button", { name: "Copy the link" }).click();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(page.getByText("Not sharing, copied.")).toBeVisible();
    });

    test("one its owner keeps shut stays shut, and one of its own opens and closes", async () => {
      await mount("popover");
      await page.getByRole("button", { name: "Kept shut" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      const about = page.getByRole("button", { name: "About due dates" });
      await about.click();
      const popover = page.getByRole("dialog", { name: "Due dates" });
      await expect.element(popover).toBeVisible();
      await expect.element(popover.getByText("A report is due on Friday.")).toBeVisible();
      await popover.getByRole("button", { name: "Hide" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect.element(about).toHaveFocus();
    });
  });
}
