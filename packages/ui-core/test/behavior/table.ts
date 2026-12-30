import { describe, expect, onTestFinished, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import { CREW_COUNT, NO_PLANETS } from "../scenarios/table.ts";
import { MAC_WEBKIT, pressInComposition, tab, wait } from "./helpers.ts";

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
      // behavior: Table.filtersWithoutAccents
      await kindFilter.fill("RÓCK");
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

    const tableOf = (label: string) => page.getByRole("table", { name: label });
    const cell = (label: string, name: string) =>
      tableOf(label).getByRole("button", { name: `Edit cell: ${name}` });
    const editor = (label: string, name: string) =>
      tableOf(label).getByRole("textbox", { name: `Edit cell: ${name}` });
    const edits = () => page.getByRole("status", { name: "Edits" }).element().textContent?.trim();

    test("what a column says of its flags wins over what the table says", async () => {
      // behavior: Table.columnsDecide
      await mount("table-edits");
      const columnsWith = (label: string, role: "button" | "textbox", name: string) =>
        ["Name", "Role", "City"].filter(
          (column) =>
            tableOf(label)
              .getByRole(role, { name: `${name}: ${column}`, exact: false })
              .elements().length > 0,
        );
      expect(columnsWith("Flags on", "button", "Edit cell")).toEqual(["Name", "City"]);
      expect(columnsWith("Flags on", "textbox", "Filter column")).toEqual(["Name", "City"]);
      expect(columnsWith("Flags off", "button", "Edit cell")).toEqual(["City"]);
      expect(columnsWith("Flags off", "textbox", "Filter column")).toEqual(["City"]);
      const toggles = page.getByRole("group", { name: "Columns" }).getByRole("button").elements();
      expect(toggles.map((toggle) => toggle.textContent?.trim())).toEqual(["Name", "City"]);
    });

    test("the text of a cell is handed over once, by Enter or by leaving it, and not by Escape", async () => {
      // behavior: Table.editsCells
      await mount("table-edits");
      await cell("Flags on", "Name, Ada").click();
      const field = editor("Flags on", "Name, Ada");
      await field.fill("Ada L.");
      // Enter that ends a composition takes the word, and Escape drops it.
      expect(pressInComposition(field.element(), "Enter")).toBe(true);
      expect(pressInComposition(field.element(), "Escape")).toBe(true);
      await expect.element(field).toHaveValue("Ada L.");
      expect(edits()).toBe("");
      await userEvent.keyboard("{Enter}");
      await expect.poll(edits).toBe("ada:name=Ada L.");
      // The keyboard goes on from the cell it was in.
      await expect.element(cell("Flags on", "Name, Ada")).toHaveFocus();

      await userEvent.keyboard("{Enter}");
      await field.fill("Nobody");
      await userEvent.keyboard("{Escape}");
      await expect.element(cell("Flags on", "Name, Ada")).toHaveFocus();
      expect(edits()).toBe("ada:name=Ada L.");

      await userEvent.keyboard("{Enter}");
      await field.fill("A.");
      await tab();
      await expect.poll(edits).toBe("ada:name=Ada L. ada:name=A.");
      // Left for another place, the focus is not taken back.
      expect(document.activeElement).not.toBe(document.body);
      await expect.element(cell("Flags on", "Name, Ada")).not.toHaveFocus();
    });

    test("opening another cell hands over the text of the one that is open", async () => {
      await mount("table-edits");
      await cell("Flags on", "Name, Ada").click();
      await editor("Flags on", "Name, Ada").fill("Ada L.");
      await cell("Flags on", "City, London").click();
      await expect.poll(edits).toBe("ada:name=Ada L.");
      const city = editor("Flags on", "City, Ada");
      await expect.element(city).toHaveFocus();
      await city.fill("Marylebone");
      // A screen reader clicks without taking the focus from the field first.
      (cell("Flags on", "Name, Alan").element() as HTMLElement).click();
      await expect.poll(edits).toBe("ada:name=Ada L. ada:city=Marylebone");
      await expect.element(editor("Flags on", "Name, Alan")).toHaveFocus();
      expect(edits()).toBe("ada:name=Ada L. ada:city=Marylebone");
    });

    test("new objects for the same rows leave the field of an open cell as it is", async () => {
      await mount("table-edits");
      await cell("Flags on", "Name, Ada").click();
      const field = editor("Flags on", "Name, Ada");
      await field.fill("Ada L.");
      const before = field.element();
      (page.getByRole("button", { name: "Draw again" }).element() as HTMLElement).click();
      await wait(50);
      expect(field.element()).toBe(before);
      await expect.element(field).toHaveFocus();
      await expect.element(field).toHaveValue("Ada L.");
      expect(edits()).toBe("");
    });

    test("Escape in a cell of a table in a dialog leaves the dialog open", async () => {
      await mount("table-edits");
      await page.getByRole("button", { name: "Open dialog" }).click();
      const dialog = page.getByRole("dialog", { name: "People" });
      await cell("In a dialog", "Name, Ada").click();
      await expect.element(editor("In a dialog", "Name, Ada")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(cell("In a dialog", "Name, Ada")).toHaveFocus();
      // A dialog that closes is still seen for a moment.
      await wait(300);
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
    });

    /** The frame of a table, which scrolls it. */
    const frame = (label: string) => {
      const found = page.getByRole("table", { name: label }).element().parentElement;
      if (!found) throw new Error(`${label} has no frame`);
      return found;
    };
    const box = (element: Element) => element.getBoundingClientRect();
    const scrollTo = async (scroller: Element, to: ScrollToOptions) => {
      scroller.scrollTo({ ...to, behavior: "instant" });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    };
    /** The element drawn in the middle of another: itself or what it holds, unless covered. */
    const shows = (element: Element) => {
      const { left, top, width, height } = box(element);
      return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    };

    test("a sticky header keeps its filters over the rows it scrolls", async () => {
      // behavior: Table.headerStaysInItsScroll
      await mount("table-sticky");
      for (const [label, last] of [
        ["Crew", CREW_COUNT - 1],
        ["Archive", 999],
      ] as const) {
        const table = page.getByRole("table", { name: label });
        const scroller = frame(label);
        scroller.scrollIntoView();
        const head = [
          table.getByRole("columnheader", { name: "Name" }).element(),
          ...table.getByRole("textbox", { name: "Filter column: Name" }).elements(),
        ];
        const before = head.map((part) => box(part).top);
        const first = table.getByRole("cell", { name: "Ada-0", exact: true }).element();
        const from = box(first).top;
        await scrollTo(scroller, { top: 60 });
        expect(box(first).top).toBeCloseTo(from - 60, 0);
        expect(head.map((part) => box(part).top)).toEqual(before);
        expect(head.map(shows)).toEqual(head.map(() => true));
        await scrollTo(scroller, { top: 1e6 });
        await expect
          .element(table.getByRole("cell", { name: `Ada-${last}`, exact: true }))
          .toBeInViewport();
        expect(head.map((part) => box(part).top)).toEqual(before);
      }
    });

    // behavior: Table.scrollsWithKeys
    test("a table that scrolls and holds no control is a stop of the Tab key", async () => {
      await mount("table-sticky");
      await expect.element(tableOf("Guests")).toBeVisible();
      const guests = frame("Guests");
      await expect.element(guests).toHaveAttribute("tabindex", "0");
      expect(page.getByRole("group", { name: "Guests" }).element()).toBe(guests);
      guests.focus();
      await userEvent.keyboard("{ArrowRight}");
      // Safari scrolls it too, as WebKit does on Linux, but not for the keys Playwright sends on a
      // Mac.
      await expect.poll(() => guests.scrollLeft > 0 || MAC_WEBKIT).toBe(true);
      // The filters of this one are what the Tab key stops at, and scrolls to.
      expect(frame("Crew").hasAttribute("tabindex")).toBe(false);
      // With room for its columns it scrolls no more, and is a stop only while it has the focus.
      if (guests.parentElement) guests.parentElement.style.width = "1200px";
      await expect.poll(() => guests.scrollWidth <= guests.clientWidth).toBe(true);
      expect(document.activeElement).toBe(guests);
      guests.blur();
      if (guests.parentElement) guests.parentElement.style.width = "1201px";
      await expect.element(guests).not.toHaveAttribute("tabindex");
    });

    // behavior: Table.firstColumnStays
    test.each(["ltr", "rtl"])(
      "a sticky first column stays with the controls before it: %s",
      async (dir) => {
        document.documentElement.dir = dir;
        try {
          await mount("table-sticky");
          const table = page.getByRole("table", { name: "Crew" });
          const scroller = frame("Crew");
          scroller.scrollIntoView();
          const [headers, , , row] = table.getByRole("row").elements();
          const lead = [
            table.getByRole("columnheader", { name: "Name" }).element(),
            table.getByRole("textbox", { name: "Filter column: Name" }).element(),
            // That of the checkbox for every row.
            ...[...(headers?.children ?? [])].slice(1, 2),
            // The second row, which is selected.
            ...[...(row?.children ?? [])].slice(0, 3),
          ];
          expect(lead).toHaveLength(6);
          const city = table.getByRole("columnheader", { name: "City" }).element();
          const before = lead.map((part) => box(part).left);
          const from = box(city).left;
          const by = dir === "rtl" ? -60 : 60;
          await scrollTo(scroller, { left: by });
          expect(box(city).left).toBeCloseTo(from - by, 0);
          lead.forEach((part, index) => {
            expect(box(part).left).toBeCloseTo(before[index] ?? Number.NaN, 0);
          });
          expect(lead.map(shows)).toEqual(lead.map(() => true));
          for (const part of lead.slice(3)) {
            expect(getComputedStyle(part).backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
          }
          // Without it, the first column goes with the others.
          const guests = frame("Guests");
          const name = page
            .getByRole("table", { name: "Guests" })
            .getByRole("columnheader")
            .first();
          const start = box(name.element()).left;
          await scrollTo(guests, { left: by });
          expect(box(name.element()).left).toBeCloseTo(start - by, 0);
        } finally {
          document.documentElement.dir = "";
        }
      },
    );

    test("a table too narrow for its words scrolls and breaks none", async () => {
      // behavior: Table.wordsStayWhole
      await mount("table-sticky");
      const scroller = frame("Guests");
      expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
      const text = document.createRange();
      const broken: string[] = [];
      for (const cell of scroller.querySelectorAll("td")) {
        const node = cell.firstChild;
        if (!(node instanceof Text)) throw new Error("a cell holds its text");
        for (const word of node.data.matchAll(/[^ -]+/g)) {
          text.setStart(node, word.index);
          text.setEnd(node, word.index + word[0].length);
          if (text.getClientRects().length > 1) broken.push(word[0]);
        }
      }
      expect(broken).toEqual([]);
    });

    const people = () => page.getByRole("table", { name: "People" });
    const names = () => cells(people()).map((row) => row[1]);
    const check = (name: string) => people().getByRole("checkbox", { name, exact: true });

    // The input itself is under the box a person sees, which its label holds.
    const press = async (check: Locator) => {
      const label = check.element().closest("label");
      if (!label) throw new Error("a check box is in its label");
      await userEvent.click(label);
    };

    test("the box in the header chooses the rows shown, and leaves those of other pages", async () => {
      // behavior: Table.selectsRows
      await mount("table-rows");
      const all = check("Select all");
      const chosen = async (ids: string) => {
        await expect.element(page.getByText(`Chosen: ${ids}`)).toBeVisible();
      };
      await expect.element(check("Select row Ada")).toBeChecked();
      await expect.element(all).toBePartiallyChecked();
      await press(all);
      await chosen("ada elsewhere alan");
      await expect.element(all).toBeChecked();
      await press(check("Select row Ada"));
      await chosen("elsewhere alan");
      await press(all);
      await press(all);
      await chosen("elsewhere");
    });

    test("a table keeps its page, shows the rows of it, and says which it went to", async () => {
      // behavior: Table.paginates
      await mount("table-rows");
      expect(names()).toEqual(["Ada", "Alan"]);
      const next = page.getByRole("button", { name: "Next page" });
      await next.click();
      await expect.element(page.getByText("Page: 2")).toBeVisible();
      expect(names()).toEqual(["Edsger", "Grace"]);
      await next.click();
      await expect.poll(names).toEqual(["Katherine"]);
    });

    test.each(["ltr", "rtl"] as const)(
      "the end of a header is dragged, and stepped with the arrow keys: %s",
      async (direction) => {
        // behavior: Table.resizesColumns
        document.documentElement.dir = direction;
        onTestFinished(() => document.documentElement.removeAttribute("dir"));
        await mount("table-rows");
        const toEnd = direction === "ltr" ? 1 : -1;
        const handle = people().getByRole("separator", { name: "Resize column: Name" });
        const header = people().getByRole("columnheader", { name: "Name", exact: false });
        const width = () => header.element().getBoundingClientRect().width;
        const before = width();
        const { left, top } = handle.element().getBoundingClientRect();
        const pointer = (type: string, by: number, target: EventTarget) =>
          target.dispatchEvent(
            new PointerEvent(type, { bubbles: true, clientX: left + by * toEnd, clientY: top }),
          );
        pointer("pointerdown", 0, handle.element());
        pointer("pointermove", -60, window);
        pointer("pointerup", -60, window);
        // A column is given a whole number of pixels, which the first width need not be.
        const dragged = Math.round(before - 60);
        await expect.poll(width).toBeCloseTo(dragged, 0);
        (handle.element() as HTMLElement).focus();
        await userEvent.keyboard(direction === "ltr" ? "{ArrowRight}" : "{ArrowLeft}");
        await expect.poll(width).toBeCloseTo(dragged + 16, 0);
      },
    );

    const headers = (table: string) =>
      [...page.getByRole("table", { name: table }).element().querySelectorAll("th")].map((th) =>
        th.getAttribute("aria-label"),
      );
    const firstRow = (table: string) =>
      [
        ...(page.getByRole("table", { name: table }).element().querySelector("tbody tr")
          ?.children ?? []),
      ].map((cell) => cell.textContent);
    const grip = (table: string, column: string) =>
      page.getByRole("table", { name: table }).getByRole("slider", {
        name: `Move column: ${column}`,
        exact: true,
      });
    /** Presses on the grip of a column, moves to a share of another header's width, and waits. */
    const drag = async (table: string, column: string, over: string, share: number) => {
      const held = grip(table, column).element();
      const header = [
        ...page.getByRole("table", { name: table }).element().querySelectorAll("th"),
      ].find((th) => th.getAttribute("aria-label") === over);
      const from = held.getBoundingClientRect();
      const to = header?.getBoundingClientRect() ?? from;
      const at = { clientX: to.left + to.width * share, clientY: to.top + to.height / 2 };
      const pointer = (type: string, where: { clientX: number; clientY: number }) =>
        held.dispatchEvent(
          new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, ...where }),
        );
      // A pointer of a script has nothing to capture.
      const capture = vi.spyOn(Element.prototype, "setPointerCapture").mockReturnValue();
      onTestFinished(() => capture.mockRestore());
      pointer("pointerdown", { clientX: from.left + 4, clientY: from.top + 4 });
      pointer("pointermove", at);
      return {
        marked: [
          ...page.getByRole("table", { name: table }).element().querySelectorAll("[data-drop]"),
        ].map((th) => `${th.getAttribute("data-drop")} ${th.getAttribute("aria-label")}`),
        release: () => pointer("pointerup", at),
      };
    };

    test.each(["ltr", "rtl"] as const)(
      "a column is dragged by its grip to a place among the others: %s",
      async (direction) => {
        // behavior: Table.movesColumns
        document.documentElement.dir = direction;
        onTestFinished(() => document.documentElement.removeAttribute("dir"));
        await mount("table-column-order");
        const far = direction === "ltr" ? 0.8 : 0.2;
        expect(headers("Planets")).toEqual(["Name", "Moons", "Year"]);
        let held = await drag("Planets", "Name", "Moons", far);
        expect(held.marked).toEqual(["after Moons"]);
        held.release();
        await expect.poll(() => headers("Planets")).toEqual(["Moons", "Name", "Year"]);
        // The cells go with their column.
        expect(firstRow("Planets")).toEqual(["95", "Jupiter", "12"]);
        held = await drag("Planets", "Year", "Moons", 1 - far);
        expect(held.marked).toEqual(["before Moons"]);
        held.release();
        await expect.poll(() => headers("Planets")).toEqual(["Year", "Moons", "Name"]);
      },
    );

    test("a drag that is given up moves nothing, and one that ends where it began", async () => {
      // behavior: Table.movesColumns
      await mount("table-column-order");
      const held = await drag("Wide", "Moons", "Name", 0.8);
      expect(held.marked).toEqual(["after Name"]);
      await userEvent.keyboard("{Escape}");
      expect(document.querySelector("[data-drop], [data-dragging]")).toBeNull();
      held.release();
      const back = await drag("Wide", "Moons", "Moons", 0.9);
      expect(back.marked).toEqual([]);
      back.release();
      await wait(50);
      await expect.element(page.getByText("Order: moons name (0)")).toBeVisible();
    });

    test("the arrow keys move a column, and the focus stays on its grip", async () => {
      // behavior: Table.movesColumns
      await mount("table-column-order");
      // The columns that the order does not name come after those it does.
      expect(headers("Wide")).toEqual(["Moons", "Name", "Kind", "Year"]);
      (grip("Wide", "Moons").element() as HTMLElement).focus();
      await expect.element(grip("Wide", "Moons")).toHaveAttribute("aria-valuenow", "1");
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(page.getByText("Order: name moons kind year (1)")).toBeVisible();
      await expect.element(grip("Wide", "Moons")).toHaveFocus();
      await expect.element(grip("Wide", "Moons")).toHaveAttribute("aria-valuenow", "2");
      await userEvent.keyboard("{End}");
      await expect.element(page.getByText("Order: name kind year moons (2)")).toBeVisible();
      await expect.element(grip("Wide", "Moons")).toHaveFocus();
      // There is nowhere to go from the end.
      await userEvent.keyboard("{ArrowRight}");
      await wait(50);
      await expect.element(page.getByText("Order: name kind year moons (2)")).toBeVisible();
      // A hidden column keeps its place, as the visible ones pass it.
      (grip("Planets", "Name").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => headers("Planets")).toEqual(["Moons", "Name", "Year"]);
      await expect.element(grip("Planets", "Name")).toHaveFocus();
      expect(grip("Planets", "Name").element().getAttribute("aria-valuemax")).toBe("3");
    });

    const said = (label: string) => page.getByLabelText(label, { exact: true });
    const services = () => page.getByRole("table", { name: "Services" });

    test("the app draws the cells of a custom column, which still filter by their text", async () => {
      // behavior: Table.drawsCustomCells
      await mount("table-cells");
      const badges = () => services().element().querySelectorAll("td .acme-badge").length;
      expect(badges()).toBe(2);
      await expect.element(services().getByText("Running")).toBeVisible();
      await expect.element(services().getByRole("button", { name: "Stop mail" })).toBeVisible();
      await services().getByRole("searchbox").or(services().getByRole("textbox")).fill("runn");
      await expect.poll(badges).toBe(1);
      await expect.element(services().getByText("Stopped")).not.toBeInTheDocument();
      // As wide as it says, where what it holds is not.
      const action = services().getByRole("columnheader", { name: "Action" }).element();
      expect(action.getBoundingClientRect().width).toBeGreaterThanOrEqual(240);
      // `editable` leaves it to the app too.
      const alone = page.getByRole("table", { name: "Drawn alone" });
      expect(alone.getByRole("button", { name: /Edit/ }).elements()).toHaveLength(0);
    });

    test("a row is pressed anywhere but on what its cells hold", async () => {
      // behavior: Table.pressesRows
      await mount("table-cells");
      const row = services().getByRole("row", { name: /Gateway/ });
      await services().getByText("Running").click();
      await expect.element(said("Pressed")).toHaveTextContent("api");
      await services().getByRole("button", { name: "Stop api" }).click();
      await expect.element(said("Stopped")).toHaveTextContent("api");
      await press(row.getByRole("checkbox"));
      await expect.element(row).toHaveAttribute("aria-selected", "true");
      await row.getByRole("button", { name: /Expand row/ }).click();
      await expect.element(page.getByText("Two regions.")).toBeVisible();
      await page.getByText("Two regions.").click();
      await row.getByRole("button", { name: /Edit/ }).click();
      await userEvent.keyboard("{Escape}");
      expect(said("Pressed").element().textContent.trim()).toBe("api");
    });

    test("the first text of a row is its button, for the keyboard too, and is pressed once", async () => {
      await mount("table-cells");
      const button = services().getByRole("button", { name: "Mail", exact: true });
      await button.click();
      await expect.element(said("Pressed")).toHaveTextContent("mail");
      (button.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => said("Pressed").element().textContent.trim()).toBe("mail mail");
    });

    test("a row's button is where the table has none of its own", async () => {
      await mount("table-cells");
      const button = (table: string, name: string) =>
        page.getByRole("table", { name: table }).getByRole("button", { name, exact: true });
      // Not in the cell that is edited, and in one of text rather than one the app draws.
      await expect.element(button("Edited first", "4")).toBeVisible();
      await expect.element(button("Drawn alone", "Mail")).toBeVisible();
      const edited = page.getByRole("table", { name: "All edited" });
      expect(edited.getByRole("button").elements()).toHaveLength(2);
      expect(edited.element().querySelector(".acme-table__row--pressable")).toBeNull();
    });
  });
}
