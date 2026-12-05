import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeHoverCard(mount: Mount) {
  describe("HoverCard", () => {
    test("keeps interactive content open across the trigger and surface", async () => {
      await mount("hover-card");
      await page.getByRole("button", { name: "Owner" }).hover();
      const link = page.getByRole("link", { name: "View profile" });
      await expect.element(link).toBeVisible();
      await link.hover();
      await expect.element(page.getByText("F2")).toBeVisible();
      await page.getByRole("button", { name: "Next action" }).hover();
      await expect.element(link).not.toBeInTheDocument();
    });
    test("keyboard focus reaches the action and returns on Escape", async () => {
      await mount("hover-card");
      const trigger = page.getByRole("button", { name: "Owner" });
      await tab();
      await expect.element(trigger).toHaveFocus();
      const link = page.getByRole("link", { name: "View profile" });
      await expect.element(link).toBeVisible();
      await tab();
      await expect.element(link).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(link).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
    });
  });
}
