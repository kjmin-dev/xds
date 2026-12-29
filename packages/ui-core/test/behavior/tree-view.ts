import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { SEARCH_OVER, tab, wait } from "./helpers.ts";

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

    test("with Shift, a press selects from the last row pressed alone, over a disabled row", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const shows = async (ids: string, changes: number) => {
        await expect.element(page.getByText(`Selected: ${ids}.`)).toBeVisible();
        await expect.element(page.getByText(`Changes: ${changes}.`)).toBeVisible();
      };
      await row("Source").click();
      await shows("src", 1);
      await row("Readme").click({ modifiers: ["Shift"] });
      await shows("src, app, notes, readme", 2);
      await expect.element(row("Lockfile")).not.toHaveAttribute("aria-selected");
      await expect.element(row("Lockfile")).not.toHaveAttribute("data-selected");
      // The range is a row of the branch too: the press does not close it.
      await expect.element(row("Source")).toHaveAttribute("aria-expanded", "true");
      // The row pressed alone stays where the ranges start: a nearer row takes rows back.
      await row("Application").click({ modifiers: ["Shift"] });
      await shows("src, app", 3);
      await row("Application").click({ modifiers: ["Shift"] });
      await shows("src, app", 3);
      await row("Lockfile").click({ modifiers: ["Shift"], force: true });
      await shows("src, app", 3);
      // A press with the modifier adds its row, and the ranges start from it.
      await row("Readme").click({ modifiers: ["ControlOrMeta"] });
      await shows("src, app, readme", 4);
      await row("Documents").click({ modifiers: ["Shift"] });
      await shows("readme, docs", 5);
      await row("Application").click({ modifiers: ["Shift"] });
      await shows("app, notes, readme", 6);
    });

    test("with Shift, the arrows, Home and End select from the row chosen to the focused one", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const shows = async (ids: string, changes: number) => {
        await expect.element(page.getByText(`Selected: ${ids}.`)).toBeVisible();
        await expect.element(page.getByText(`Changes: ${changes}.`)).toBeVisible();
      };
      await tab();
      await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
      await expect.element(row("Application")).toHaveFocus();
      await shows("app", 1);
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await expect.element(row("Notes")).toHaveFocus();
      await shows("app, notes", 2);
      // The focus passes over the disabled row, and so does the range.
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await expect.element(row("Readme")).toHaveFocus();
      await shows("app, notes, readme", 3);
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await expect.element(row("Notes")).toHaveFocus();
      await shows("app, notes", 4);
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await shows("app", 5);
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await expect.element(row("Source")).toHaveFocus();
      await shows("src, app", 6);
      // No row is above the first one: nothing changes, and nobody is told.
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await expect.element(row("Source")).toHaveFocus();
      await shows("src, app", 6);
      await userEvent.keyboard("{Shift>}{End}{/Shift}");
      await expect.element(row("Documents")).toHaveFocus();
      await shows("app, notes, readme, docs", 7);
      await userEvent.keyboard("{Shift>}{Home}{/Shift}");
      await expect.element(row("Source")).toHaveFocus();
      await shows("src, app", 8);
    });

    test("Space chooses what typing found once the search is over", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      await tab();
      await userEvent.keyboard("r");
      await expect
        .element(tree.getByRole("treeitem", { name: "Readme", exact: true }))
        .toHaveFocus();
      await wait(SEARCH_OVER);
      await userEvent.keyboard(" ");
      await expect.element(page.getByText("Selected: readme.")).toBeVisible();
    });

    test("Space chooses the focused row alone, as Enter does", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      await tab();
      await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}{ArrowDown}");
      await expect
        .element(tree.getByRole("treeitem", { name: "Notes", exact: true }))
        .toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(page.getByText("Selected: notes.")).toBeVisible();
      await expect.element(page.getByText("Changes: 2.")).toBeVisible();
      await userEvent.keyboard(" ");
      await wait(50);
      await expect.element(page.getByText("Selected: notes.")).toBeVisible();
      await expect.element(page.getByText("Changes: 2.")).toBeVisible();
    });

    test("Ctrl or Cmd with A selects every row but the disabled ones, and moves no range", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const shows = async (ids: string, changes: number) => {
        await expect.element(page.getByText(`Selected: ${ids}.`)).toBeVisible();
        await expect.element(page.getByText(`Changes: ${changes}.`)).toBeVisible();
      };
      await tab();
      await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
      await shows("app", 1);
      await userEvent.keyboard("{Control>}a{/Control}");
      await shows("src, app, notes, readme, docs", 2);
      await expect.element(row("Lockfile")).not.toHaveAttribute("data-selected");
      // The rows of a closed branch are not shown, and are not selected.
      await userEvent.keyboard("{End}{ArrowRight}");
      await expect.element(row("Guide")).toHaveAttribute("aria-selected", "false");
      await userEvent.keyboard("{Meta>}a{/Meta}");
      await shows("src, app, notes, readme, docs, guide", 3);
      await expect.element(row("Draft")).not.toHaveAttribute("data-selected");
      await userEvent.keyboard("{Control>}a{/Control}");
      await shows("src, app, notes, readme, docs, guide", 3);
      // The ranges still start from the row chosen with Enter.
      await expect.element(row("Documents")).toHaveFocus();
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await expect.element(row("Readme")).toHaveFocus();
      await shows("app, notes, readme", 4);
    });

    test("a range starts from the focused row once a closed branch hides the row chosen", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Project files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const shows = async (ids: string, changes: number) => {
        await expect.element(page.getByText(`Selected: ${ids}.`)).toBeVisible();
        await expect.element(page.getByText(`Changes: ${changes}.`)).toBeVisible();
      };
      await tab();
      await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
      await shows("app", 1);
      await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
      await expect.element(row("Source")).toHaveFocus();
      await expect.element(row("Source")).toHaveAttribute("aria-expanded", "false");
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await expect.element(row("Readme")).toHaveFocus();
      await shows("src, readme", 2);
      // The row the range began on stays its start: the way back gives the rows back.
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await shows("src, readme, docs", 3);
      await userEvent.keyboard("{Shift>}{ArrowUp}{ArrowUp}{/Shift}");
      await expect.element(row("Source")).toHaveFocus();
      await shows("src", 5);
    });

    test("an owner that keeps its selection is asked once for each range, and keeps it", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Pinned files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      const asked = async (times: number) => {
        await expect.element(page.getByText(`Asked: ${times}.`)).toBeVisible();
        await expect.element(row("One")).toHaveAttribute("aria-selected", "true");
        await expect.element(row("Two")).toHaveAttribute("aria-selected", "false");
        await expect.element(row("Three")).toHaveAttribute("aria-selected", "false");
      };
      await asked(0);
      // No row was pressed alone: the range starts from the row the focus would be on.
      await row("Two").click({ modifiers: ["Shift"] });
      await asked(1);
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await expect.element(row("Three")).toHaveFocus();
      await asked(2);
      await userEvent.keyboard("{Control>}a{/Control}");
      await asked(3);
      // The selection it has is the one asked for: nothing to ask.
      await userEvent.keyboard("{Shift>}{Home}{/Shift}");
      await expect.element(row("One")).toHaveFocus();
      await asked(3);
    });

    test("a tree that keeps its own selection takes the ranges", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Recent files" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      await expect.element(row("First")).toHaveAttribute("aria-selected", "true");
      await row("Third").click({ modifiers: ["Shift"] });
      await expect.element(page.getByText("Recent: first, second, third.")).toBeVisible();
      await expect.element(row("Second")).toHaveAttribute("aria-selected", "true");
      await expect.element(row("Third")).toHaveAttribute("aria-selected", "true");
      await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
      await expect.element(row("Second")).toHaveFocus();
      await expect.element(page.getByText("Recent: first, second.")).toBeVisible();
      await expect.element(row("Third")).toHaveAttribute("aria-selected", "false");
    });

    test("a tree of one selected row takes no range", async () => {
      await mount("tree-view");
      const tree = page.getByRole("tree", { name: "Archive" });
      const row = (name: string) => tree.getByRole("treeitem", { name, exact: true });
      await expect.element(tree).not.toHaveAttribute("aria-multiselectable");
      await row("Older").click();
      await expect.element(page.getByText("Archived: older.")).toBeVisible();
      await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await expect.element(row("Oldest")).toHaveFocus();
      await expect.element(page.getByText("Archived: older.")).toBeVisible();
      await row("Older").click();
      await row("Oldest").click({ modifiers: ["Shift"] });
      await expect.element(page.getByText("Archived: oldest.")).toBeVisible();
      await userEvent.keyboard("{Control>}a{/Control}");
      await expect.element(page.getByText("Archived: oldest.")).toBeVisible();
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
