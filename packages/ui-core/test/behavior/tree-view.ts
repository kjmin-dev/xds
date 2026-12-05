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
  });
}
