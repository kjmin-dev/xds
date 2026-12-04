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
  });
}
