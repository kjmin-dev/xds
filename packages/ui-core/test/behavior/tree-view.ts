import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { tab } from "./helpers.ts";

export function describeTreeView(mount: Mount) {
  describe("TreeView", () => {
    test("expands branches, navigates descendants, selects and finds a node by typing", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      await tab();
      await expect.element(row("Source")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(row("Source")).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(row("Application")).toHaveFocus();
      await expect.element(row("Application")).toHaveAttribute("aria-level", "2");
      await userEvent.keyboard("{Enter}");
      await expect.element(row("Application")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(row("Source")).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(row("Notes")).not.toBeInTheDocument();
      await userEvent.keyboard("r");
      await expect.element(row("Readme")).toHaveFocus();
      await userEvent.keyboard("{Home}");
      await expect.element(row("Source")).toHaveFocus();
    });

    test("the arrows pass over a disabled row, down the tree and into a branch", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      await expect.element(row("Lockfile")).toHaveAttribute("aria-disabled", "true");
      await tab();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(row("Readme")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(row("Documents")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(row("Documents")).toHaveAttribute("aria-expanded", "true");
      // The branch's first row is disabled: the focus goes to the next, from which the arrow
      // back leads to the branch again.
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(row("Guide")).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}");
      await expect.element(row("Documents")).toHaveFocus();
      await userEvent.keyboard("{ArrowUp}{ArrowUp}");
      await expect.element(row("Source")).toHaveFocus();
    });

    test("selects several rows, with a modifier and with Shift", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const selected = async (ids: string) => {
        await expect.element(page.getByText(`Selected: ${ids}.`)).toBeVisible();
      };
      await expect.element(tree).toHaveAttribute("aria-multiselectable", "true");
      await row("Source").click();
      await selected("src");
      await row("Readme").click({ modifiers: ["ControlOrMeta"] });
      await selected("src, readme");
      await expect.element(row("Source")).toHaveAttribute("aria-selected", "true");
      await expect.element(row("Readme")).toHaveAttribute("aria-selected", "true");
      await expect.element(row("Application")).toHaveAttribute("aria-selected", "false");
      // A plain press starts again from the row it is on.
      await row("Application").click();
      await selected("app");
      // With Shift, a press takes the rows from the last one pressed to it.
      await row("Notes").click({ modifiers: ["Shift"] });
      await selected("app, notes");
      // A disabled row is not selected by a press.
      await row("Lockfile").click({ force: true });
      await selected("app, notes");
    });

    test("from right to left the arrows are mirrored, into a branch and out of it", async () => {
      const previous = document.documentElement.dir;
      document.documentElement.dir = "rtl";
      try {
        await mount("tree-view");
        const tree = page.getByRole("tree", { name: "Project files" });
        const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
        await tab();
        await expect.element(row("Source")).toHaveFocus();
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(row("Source")).toHaveAttribute("aria-expanded", "false");
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(row("Source")).toHaveAttribute("aria-expanded", "true");
        await expect.element(row("Source")).toHaveFocus();
        await userEvent.keyboard("{ArrowLeft}");
        await expect.element(row("Application")).toHaveFocus();
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(row("Source")).toHaveFocus();
        await userEvent.keyboard("{ArrowRight}");
        await expect.element(row("Source")).toHaveAttribute("aria-expanded", "false");
      } finally {
        document.documentElement.dir = previous;
      }
    });
  });
}
