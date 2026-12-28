import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

export function describeCollapsible(mount: Mount) {
  describe("Collapsible", () => {
    test("toggles disclosure region and respects disabled", async () => {
      await mount("collapsible");
      const trigger = page.getByRole("button", { name: "Details" });
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("Hidden details body")).toBeVisible();
      await trigger.click();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");

      const locked = page.getByRole("button", { name: "Locked" });
      await expect.element(locked).toBeDisabled();
    });

    // behavior: Collapsible.opensFromFindInPage
    test("find in page reaches a closed body and opens it, unless it is disabled", async () => {
      await mount("collapsible");
      const panel = (name: string) => {
        const trigger = page.getByRole("button", { name }).element();
        const found = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
        if (!found) throw new Error("the title controls no panel");
        return found;
      };
      await expect.element(panel("Details")).toHaveAttribute("hidden", "until-found");
      // The search skips what `visibility` hides.
      expect(getComputedStyle(panel("Details")).visibility).toBe("visible");
      // It takes no room while it is closed, not even its hairline.
      expect(panel("Details").getBoundingClientRect().height).toBe(0);
      await expect.element(panel("Locked")).toHaveAttribute("hidden", "");
      // What the browser sends a hidden element it is about to show.
      panel("Details").dispatchEvent(new Event("beforematch", { bubbles: true }));
      const trigger = page.getByRole("button", { name: "Details" });
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(panel("Details")).not.toHaveAttribute("hidden");
      await expect.element(page.getByText("Hidden details body")).toBeVisible();
      await trigger.click();
      await expect.element(panel("Details")).toHaveAttribute("hidden", "until-found");
    });
  });
}
