import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DEFAULT_LABELS } from "../../src/labels.ts";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeBreadcrumb(mount: Mount) {
  describe("Breadcrumb", () => {
    test("a trail is a navigation landmark of links, and the last place is the current page", async () => {
      await mount("breadcrumb");
      const trail = page.getByRole("navigation", { name: DEFAULT_LABELS.breadcrumb });
      await expect.element(trail).toBeVisible();
      const items = trail.getByRole("listitem").elements();
      expect(items).toHaveLength(3);
      await expect
        .element(trail.getByRole("link", { name: "Home" }))
        .toHaveAttribute("href", "#top");
      await expect.element(trail.getByRole("link", { name: "Projects" })).toBeVisible();
      // The current place is not a link, and says that it is the page.
      expect(trail.getByRole("link", { name: "Website redesign" }).elements()).toHaveLength(0);
      await expect
        .element(trail.getByText("Website redesign"))
        .toHaveAttribute("aria-current", "page");
      // The chevrons are decoration.
      for (const icon of trail.element().querySelectorAll("svg")) {
        expect(icon.getAttribute("aria-hidden")).toBe("true");
      }
    });

    test("a place without an address calls its onPress, from the pointer and the keyboard", async () => {
      await mount("breadcrumb");
      const projects = page.getByRole("link", { name: "Projects" });
      await tab();
      await tab();
      await expect.element(projects).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Moved: 1")).toBeVisible();
      await projects.click();
      await expect.element(page.getByText("Moved: 2")).toBeVisible();
    });
  });
}
