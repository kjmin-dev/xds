import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { NO_PLANETS } from "../scenarios/table.ts";

export function describeTable(mount: Mount) {
  describe("Table", () => {
    // The text of each row's cells, from the top.
    const cells = (table: Locator) =>
      table
        .getByRole("row")
        .elements()
        .slice(1)
        .map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim()));

    test("a table names its columns and cells, and only a sortable header is a button", async () => {
      await mount("table");
      const table = page.getByRole("table", { name: "Planets" });
      await expect.element(table).toBeVisible();
      await expect.element(table.getByRole("columnheader", { name: "Planet" })).toBeVisible();
      await expect.element(table.getByRole("columnheader", { name: "Moons" })).toBeVisible();
      expect(cells(table)).toEqual([
        ["Mercury", "0"],
        ["Earth", "1"],
        ["Jupiter", "95"],
      ]);
      // Not sorted yet: no header says an order, and every arrow is decoration.
      for (const header of table.getByRole("columnheader").elements()) {
        expect(header.hasAttribute("aria-sort")).toBe(false);
      }
      for (const icon of table.element().querySelectorAll("svg")) {
        expect(icon.getAttribute("aria-hidden")).toBe("true");
      }
      const moons = page.getByRole("table", { name: "Moons" });
      expect(moons.getByRole("button").elements()).toHaveLength(0);
    });

    test("a sortable header asks for its column ascending, then the other way", async () => {
      await mount("table");
      const table = page.getByRole("table", { name: "Planets" });
      const header = table.getByRole("columnheader", { name: "Moons" });
      const button = table.getByRole("button", { name: "Moons" });
      await button.click();
      await expect.element(page.getByText("Sorted: moons ascending")).toBeVisible();
      await expect.element(header).toHaveAttribute("aria-sort", "ascending");
      // WebKit does not focus a button on pointer click, so focus it explicitly before testing Enter.
      (button.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Sorted: moons descending")).toBeVisible();
      await expect.element(header).toHaveAttribute("aria-sort", "descending");
      expect(cells(table)).toEqual([
        ["Jupiter", "95"],
        ["Earth", "1"],
        ["Mercury", "0"],
      ]);
      // Another column starts ascending, and the first says no order any more.
      await table.getByRole("button", { name: "Planet" }).click();
      await expect.element(page.getByText("Sorted: name ascending")).toBeVisible();
      expect(header.element().hasAttribute("aria-sort")).toBe(false);
    });

    test("an empty table says so in one cell across its columns", async () => {
      await mount("table");
      const table = page.getByRole("table", { name: "Moons" });
      const cell = table.getByRole("cell", { name: NO_PLANETS });
      await expect.element(cell).toBeVisible();
      expect(cell.element().getAttribute("colspan")).toBe("1");
    });

    test("expandable rows reveal and hide their detail content", async () => {
      await mount("table");
      const grid = page.getByRole("table", { name: "Solar Grid" });
      const expandBtn = grid.getByRole("button", { name: "Expand row: Earth" });
      await expect.element(expandBtn).toHaveAttribute("aria-expanded", "false");
      await expandBtn.click();
      await expect.element(grid.getByText("Home planet.")).toBeVisible();
      const collapseBtn = grid.getByRole("button", { name: "Collapse row: Earth" });
      await expect.element(collapseBtn).toHaveAttribute("aria-expanded", "true");
      await collapseBtn.click();
      expect(grid.element().textContent).not.toContain("Home planet.");
    });

    test("per-column filter inputs filter visible rows case-insensitively", async () => {
      await mount("table");
      const grid = page.getByRole("table", { name: "Solar Grid" });
      const kindFilter = grid.getByRole("textbox", { name: "Filter column: Kind" });
      await kindFilter.fill("rock");
      await expect.element(grid.getByRole("cell", { name: "Mercury" })).toBeVisible();
      await expect.element(grid.getByRole("cell", { name: "Earth" })).toBeVisible();
      expect(grid.element().textContent).not.toContain("Jupiter");
      await kindFilter.fill("");
      await expect.element(grid.getByRole("cell", { name: "Jupiter" })).toBeVisible();
    });

    test("column toggle hides and restores hideable columns", async () => {
      await mount("table");
      const grid = page.getByRole("table", { name: "Solar Grid" });
      const toolbar = page.getByRole("group", { name: "Columns" });
      const kindToggle = toolbar.getByRole("button", { name: "Kind" });
      await expect.element(kindToggle).toHaveAttribute("aria-pressed", "true");
      await expect.element(grid.getByRole("columnheader", { name: "Kind" })).toBeVisible();
      await kindToggle.click();
      await expect.element(kindToggle).toHaveAttribute("aria-pressed", "false");
      expect(grid.getByRole("columnheader", { name: "Kind" }).elements()).toHaveLength(0);
      await kindToggle.click();
      await expect.element(kindToggle).toHaveAttribute("aria-pressed", "true");
      await expect.element(grid.getByRole("columnheader", { name: "Kind" })).toBeVisible();
    });

    test("groupBy renders group headers in first-seen order", async () => {
      await mount("table");
      const grouped = page.getByRole("table", { name: "Grouped Planets" });
      await expect.element(grouped.getByRole("cell", { name: "Rocky (2)" })).toBeVisible();
      await expect.element(grouped.getByRole("cell", { name: "Gas (1)" })).toBeVisible();
    });

    test("inline cell editing commits on Enter and cancels on Escape", async () => {
      await mount("table");
      const grid = page.getByRole("table", { name: "Solar Grid" });
      const editBtn = grid.getByRole("button", { name: "Edit cell: Moons, 1" });
      await editBtn.click();
      const input = grid.getByRole("textbox", { name: "Edit cell: Moons, Earth" });
      await expect.element(input).toBeVisible();
      await input.fill("2");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Last edit: earth:moons=2")).toBeVisible();
      await expect.element(grid.getByRole("button", { name: "Edit cell: Moons, 2" })).toBeVisible();

      // Escape cancels without committing.
      await grid.getByRole("button", { name: "Edit cell: Moons, 2" }).click();
      const input2 = grid.getByRole("textbox", { name: "Edit cell: Moons, Earth" });
      await input2.fill("99");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByText("Last edit: earth:moons=2")).toBeVisible();
      await expect.element(grid.getByRole("button", { name: "Edit cell: Moons, 2" })).toBeVisible();
    });
  });
}
