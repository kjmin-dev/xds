import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab as pressTab } from "./helpers.ts";

export function describeTabs(mount: Mount) {
  describe("Tabs", () => {
    test("the selected tab is marked, and a press selects another", async () => {
      await mount("tabs");
      const list = page.getByRole("tablist", { name: "Workspace pages" });
      await expect
        .element(list.getByRole("tab", { name: "Overview" }))
        .toHaveAttribute("aria-selected", "true");
      await list.getByRole("tab", { name: "Members" }).click();
      await expect
        .element(list.getByRole("tab", { name: "Members" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(list.getByRole("tab", { name: "Overview" }))
        .toHaveAttribute("aria-selected", "false");
      // The row may leave the panels to the app, but a tab must not point at a panel that is
      // not there.
      const dangling = list
        .getByRole("tab")
        .elements()
        .map((tab) => tab.getAttribute("aria-controls"))
        .filter((id) => id !== null && document.getElementById(id) === null);
      expect(dangling).toEqual([]);
    });

    test("the arrow keys, Home and End move the selection", async () => {
      await mount("tabs");
      const tab = (name: string) => page.getByRole("tab", { name });
      await pressTab();
      await expect.element(tab("Overview")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(tab("Activity")).toHaveFocus();
      await expect.element(tab("Activity")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{End}");
      await expect.element(tab("Billing")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{Home}");
      await expect.element(tab("Overview")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(tab("Billing")).toHaveAttribute("aria-selected", "true");
    });
  });
}
