import { describe, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import type { Mount } from "../behavior.ts";
import {
  STOP_COUNT,
  STOP_PLACEHOLDER,
  VIRTUAL_SIDEBAR_COUNT,
  VIRTUAL_TABLE_COUNT,
  VIRTUAL_TREE_COUNT,
  ZURICH,
} from "../scenarios/virtual-rows.ts";
import { holdsFocus, isFocused, selectField, tab, wait } from "./helpers.ts";

export function describeVirtualRows(mount: Mount) {
  // A list of very many options draws only the rows in view. What a person can do in it is
  // what they can do in any list: every option is a key, a search or a scroll away.
  describe("A list of very many options", () => {
    const drawn = () => page.getByRole("option").elements();
    const stop = (index: number, list: Locator) =>
      list.getByRole("option", { name: `Stop ${String(index).padStart(4, "0")}`, exact: true });

    /** The element that scrolls an option, which shows all of the option. */
    const inView = (option: Locator) => {
      const element = option.element();
      let scroller = element.parentElement;
      while (scroller && scroller.scrollHeight <= scroller.clientHeight) {
        scroller = scroller.parentElement;
      }
      if (!scroller) return false;
      const row = element.getBoundingClientRect();
      const view = scroller.getBoundingClientRect();
      return row.top >= view.top - 1 && row.bottom <= view.bottom + 1;
    };

    const open = async () => {
      await mount("virtual-rows");
      const field = selectField("Stop");
      await expect.element(field).toHaveTextContent(STOP_PLACEHOLDER);
      await field.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      // It takes the focus a frame later, and a key pressed before that is lost.
      await expect.poll(() => holdsFocus(list)).toBe(true);
      return { field, list };
    };

    test("draws the rows in view, and each says where it is among them all", async () => {
      const { list } = await open();
      await expect.poll(() => drawn().length).toBeGreaterThan(5);
      expect(drawn().length).toBeLessThan(120);
      const first = stop(0, list);
      await expect.element(first).toHaveAttribute("aria-posinset", "1");
      await expect.element(first).toHaveAttribute("aria-setsize", String(STOP_COUNT));
      // The list is as long as if every row were drawn.
      const scroller = first.element().closest<HTMLElement>('[class*="__content"]');
      expect(scroller?.scrollHeight).toBeGreaterThan(STOP_COUNT * 20);
    });

    test("End and Home reach the last and the first option, drawn and in view", async () => {
      const { list } = await open();
      await userEvent.keyboard("{End}");
      const last = stop(STOP_COUNT - 1, list);
      await expect.poll(() => isFocused(last)).toBe(true);
      await expect.element(last).toHaveAttribute("aria-posinset", String(STOP_COUNT));
      await expect.poll(() => inView(last)).toBe(true);
      await expect.element(stop(0, list)).not.toBeInTheDocument();
      await userEvent.keyboard("{Home}");
      const first = stop(0, list);
      await expect.poll(() => isFocused(first)).toBe(true);
      await expect.poll(() => inView(first)).toBe(true);
      await expect.element(last).not.toBeInTheDocument();
    });

    test("the arrow keys move through rows as the list scrolls to them", async () => {
      const { list } = await open();
      await userEvent.keyboard("{Home}");
      for (let step = 0; step < 45; step++) await userEvent.keyboard("{ArrowDown}");
      const reached = stop(45, list);
      await expect.poll(() => isFocused(reached)).toBe(true);
      await expect.poll(() => inView(reached)).toBe(true);
      await expect.element(reached).toHaveAttribute("aria-posinset", "46");
    });

    test("PageDown and PageUp move the highlight by about a page", async () => {
      const { list } = await open();
      await userEvent.keyboard("{Home}");
      await expect.poll(() => isFocused(stop(0, list))).toBe(true);
      const position = () =>
        Number(
          drawn()
            .find((option) => option.hasAttribute("data-highlighted"))
            ?.getAttribute("aria-posinset"),
        );
      await userEvent.keyboard("{PageDown}");
      await expect.poll(position).toBeGreaterThan(3);
      const page1 = position();
      expect(page1).toBeLessThan(60);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(position).toBeGreaterThan(page1);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(position).toBe(page1);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(position).toBe(1);
    });

    test("typing jumps to an option that was not drawn, and Enter chooses it", async () => {
      const { field, list } = await open();
      const zurich = list.getByRole("option", { name: "Zurich", exact: true });
      await expect.element(zurich).not.toBeInTheDocument();
      await userEvent.keyboard("z");
      await expect.poll(() => isFocused(zurich)).toBe(true);
      await expect.poll(() => inView(zurich)).toBe(true);
      await expect.element(zurich).toHaveAttribute("aria-posinset", String(ZURICH + 1));
      await expect.element(zurich).toHaveAccessibleDescription("The end of the line");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(field).toHaveTextContent("Zurich");
      await expect.element(page.getByText("Stop: zurich")).toBeVisible();
      await expect.element(field).toHaveFocus();
    });

    test("the keys still reach an option in view after the page takes another density", async () => {
      const { list } = await open();
      await userEvent.keyboard("{Home}");
      const second = stop(1, list);
      await expect.poll(() => inView(second)).toBe(true);
      const height = () => second.element().getBoundingClientRect().height;
      const comfortable = height();
      document.documentElement.dataset.density = "compact";
      try {
        await expect.poll(height).toBeLessThan(comfortable - 1);
        // Each step from a list at rest, as a person takes them: a row asked for while the list
        // still moves may come to its middle, where a place that is off does not show.
        await wait(200);
        await userEvent.keyboard("{End}");
        const last = stop(STOP_COUNT - 1, list);
        await expect.poll(() => isFocused(last)).toBe(true);
        await expect.poll(() => inView(last)).toBe(true);
        await wait(200);
        await userEvent.keyboard("z");
        const zurich = list.getByRole("option", { name: "Zurich", exact: true });
        await expect.poll(() => isFocused(zurich)).toBe(true);
        // Where it stays: rows laid out by the heights they had pass through the view and leave it.
        await wait(200);
        expect(inView(zurich)).toBe(true);
      } finally {
        delete document.documentElement.dataset.density;
      }
    });

    test("opens on the chosen option, wherever it is", async () => {
      const { field, list } = await open();
      await userEvent.keyboard("z");
      const zurich = list.getByRole("option", { name: "Zurich", exact: true });
      await expect.poll(() => isFocused(zurich)).toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(field).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      const again = page.getByRole("listbox").getByRole("option", { name: "Zurich", exact: true });
      await expect.element(again).toHaveAttribute("aria-selected", "true");
      await expect.poll(() => inView(again)).toBe(true);
    });

    /** Opens the list, scrolls it to its middle and gives the first row that is all in view. */
    const openInTheMiddle = async () => {
      const { list } = await open();
      const first = stop(0, list);
      await expect.element(first).toBeInTheDocument();
      const scroller = first.element().closest<HTMLElement>('[class*="__content"]');
      if (!scroller) throw new Error("the list has no element that scrolls");
      // Once the list is placed: until then nothing bounds its height, and it has nowhere to
      // scroll to.
      await expect.poll(() => scroller.scrollHeight > scroller.clientHeight * 2).toBe(true);
      scroller.scrollTop = scroller.scrollHeight / 2;
      await expect
        .poll(() => Number(drawn()[0]?.getAttribute("aria-posinset")))
        .toBeGreaterThan(STOP_COUNT / 4);
      await expect.element(first).not.toBeInTheDocument();
      const middle = drawn().find((option) => inView(page.elementLocator(option)));
      if (!middle) throw new Error("no row is in view");
      return { scroller, middle };
    };

    test("scrolling draws the rows it comes to", async () => {
      const { middle } = await openInTheMiddle();
      // A press on a row that scrolling drew chooses it.
      const name = middle.querySelector('[id$="label"], span span')?.textContent?.trim() ?? "";
      await page.elementLocator(middle).click();
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(selectField("Stop")).toHaveTextContent(name);
    });

    test("a row the pointer is on stays there while the list finishes opening", async () => {
      const { scroller, middle } = await openInTheMiddle();
      await page.elementLocator(middle).hover();
      await expect.element(page.elementLocator(middle)).toHaveAttribute("data-highlighted");
      const { scrollTop } = scroller;
      // Past the ten frames in which Zag looks for the row to open the list on.
      for (let frame = 0; frame < 20; frame++) await new Promise(requestAnimationFrame);
      expect(scroller.scrollTop).toBe(scrollTop);
    });

    test("a form is given the choice, and its reset puts the default back", async () => {
      await mount("virtual-rows");
      const line = selectField("Line");
      await expect.element(line).toHaveTextContent("Zurich");
      const form = line.element().closest("form");
      if (!form) throw new Error("the select is not in a form");
      const submitted = () => new FormData(form).get("line");
      expect(submitted()).toBe("zurich");
      await line.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await userEvent.keyboard("{Home}");
      await expect.poll(() => isFocused(stop(0, list))).toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(line).toHaveTextContent("Stop 0000");
      await expect.poll(submitted).toBe("stop-0");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(line).toHaveTextContent("Zurich");
      await expect.poll(submitted).toBe("zurich");
    });

    test("a time picker of every minute opens on the chosen time and reaches the last", async () => {
      await mount("virtual-rows");
      // ICU writes a narrow no-break space before the day period, which `\\s` matches.
      const time = (text: string) => new RegExp(`^${text.replace(" ", "\\s")}$`);
      const departure = selectField("Departure");
      await departure.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      const chosen = list.getByRole("option", { name: time("9:30 AM") });
      await expect.element(chosen).toHaveAttribute("aria-selected", "true");
      await expect.element(chosen).toHaveAttribute("aria-posinset", String(9 * 60 + 30 + 1));
      await expect.element(chosen).toHaveAttribute("aria-setsize", String(24 * 60));
      await expect.poll(() => inView(chosen)).toBe(true);
      expect(drawn().length).toBeLessThan(120);
      await userEvent.keyboard("{End}");
      const last = list.getByRole("option", { name: time("11:59 PM") });
      await expect.poll(() => isFocused(last)).toBe(true);
      await expect.poll(() => inView(last)).toBe(true);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(() => isFocused(last)).toBe(false);
      await userEvent.keyboard("{End}{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(page.getByText("Departure: 23:59")).toBeVisible();
    });

    test("a combobox narrows them as the person types, and its keys reach the last match", async () => {
      await mount("virtual-rows");
      await tab();
      await tab();
      const place = page.getByRole("combobox", { name: "Place" });
      await expect.element(place).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.poll(() => drawn().length).toBeGreaterThan(5);
      expect(drawn().length).toBeLessThan(120);
      await expect.element(stop(0, list)).toHaveAttribute("aria-setsize", String(STOP_COUNT));
      // Stops 1900 to 1999 start with it.
      await userEvent.keyboard("stop 19");
      const first = stop(1900, list);
      await expect.poll(() => isFocused(first)).toBe(true);
      await expect.element(first).toHaveAttribute("aria-posinset", "1");
      await expect.element(first).toHaveAttribute("aria-setsize", "100");
      // Up from the first match is the last, which the list had not drawn.
      await userEvent.keyboard("{ArrowUp}");
      const last = stop(1999, list);
      await expect.poll(() => isFocused(last)).toBe(true);
      await expect.poll(() => inView(last)).toBe(true);
      await expect.element(last).toHaveAttribute("aria-posinset", "100");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(place).toHaveValue("Stop 1999");
      await expect.element(page.getByText("Place: stop-1999")).toBeVisible();
    });

    test("a long table draws only visible rows and exposes aria-rowcount and aria-rowindex", async () => {
      await mount("virtual-rows");
      const table = page.getByRole("table", { name: "Long table" });
      await expect.element(table).toBeVisible();
      await expect.element(table).toHaveAttribute("aria-rowcount", String(VIRTUAL_TABLE_COUNT + 1));
      const bodyRows = () => [...table.element().querySelectorAll("tbody tr.acme-table__row")];
      await expect.poll(() => bodyRows().length).toBeGreaterThan(3);
      expect(bodyRows().length).toBeLessThan(120);
      expect(bodyRows()[0]?.getAttribute("aria-rowindex")).toBe("2");
      const scroller =
        table.element().closest<HTMLElement>("div[style*='overflow']") ??
        table.element().parentElement?.parentElement;
      if (scroller) {
        scroller.scrollTop = scroller.scrollHeight;
        scroller.dispatchEvent(new Event("scroll"));
      }
      await expect
        .element(
          table.getByRole("cell", {
            name: `Row ${String(VIRTUAL_TABLE_COUNT - 1).padStart(4, "0")}`,
          }),
        )
        .toBeVisible();
    });

    test("a long tree draws only visible rows and Ctrl+A selects all visible nodes", async () => {
      await mount("virtual-rows");
      const tree = page.getByRole("tree", { name: "Long tree" });
      await expect.element(tree).toBeVisible();
      const items = () => tree.getByRole("treeitem").elements();
      await expect.poll(() => items().length).toBeGreaterThan(3);
      expect(items().length).toBeLessThan(120);
      const first = tree.getByRole("treeitem", { name: "Node 0000", exact: true });
      await first.click();
      await expect.element(page.getByText("Tree selected count: 1")).toBeVisible();
      await userEvent.keyboard("{Control>}a{/Control}");
      await expect
        .element(page.getByText(`Tree selected count: ${VIRTUAL_TREE_COUNT}`))
        .toBeVisible();
    });

    test("a long sidebar draws only visible places and reveals far items on scroll", async () => {
      await mount("virtual-rows");
      const nav = page.getByRole("navigation", { name: "Long navigation" });
      await expect.element(nav).toBeVisible();
      const buttons = () => nav.getByRole("button").elements();
      await expect.poll(() => buttons().length).toBeGreaterThan(3);
      expect(buttons().length).toBeLessThan(120);
      const places = nav.element().querySelector<HTMLElement>(".overflow-y-auto");
      if (places) {
        places.scrollTop = places.scrollHeight;
        places.dispatchEvent(new Event("scroll"));
      }
      await expect
        .element(
          nav.getByRole("button", {
            name: `Place ${String(VIRTUAL_SIDEBAR_COUNT - 1).padStart(4, "0")}`,
          }),
        )
        .toBeVisible();
    });
  });
}
