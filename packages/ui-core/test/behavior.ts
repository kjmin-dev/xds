// How the interactive components behave, checked the way a person meets them: through roles,
// accessible names, ARIA state, the keyboard and the pointer. Nothing here knows which
// framework drew the component, so every web component library runs the same checks: its
// test/behavior.test.tsx mounts each scenario of scenarios.ts with its own components and calls
// describeBehavior, imported from @acme/ui-core/test/behavior.

import { describe, expect, test, vi } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { CHECKBOX_DASH, CHECKBOX_MARK } from "../src/checkbox.ts";
import { DEFAULT_LABELS } from "../src/labels.ts";
import {
  CONFIRM,
  COUNTRY_PLACEHOLDER,
  KEPT,
  KEPT_NOTES,
  LINKS,
  PART_NAMES,
  LEAVE_ERROR,
  LEAVE_PLACEHOLDER,
  QUESTION,
  QUESTIONS,
  type Scenario,
  SIZE_ERROR,
  START_ERROR,
  START_PLACEHOLDER,
  QUEUED,
  TOAST,
  NO_PLANETS,
} from "./scenarios.ts";

/**
 * Renders a scenario into the page, and returns or resolves once it is there. The test file
 * removes it again after each test.
 */
export type Mount = (scenario: Scenario) => void | Promise<void>;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether focus is on the element or inside it. */
const holdsFocus = (locator: Locator) => locator.element().contains(document.activeElement);

// The ARIA Authoring Practices give a menu or a list box two ways to move the keyboard's focus
// through its items: DOM focus moves to the item, or stays on the menu or the list and its
// aria-activedescendant names the item, as with Zag.js. Assistive technology reports either as
// focus on the item.
const isFocused = (locator: Locator) => {
  const element = locator.element();
  const focused = document.activeElement;
  return (
    focused === element ||
    (element.id !== "" && focused?.getAttribute("aria-activedescendant") === element.id)
  );
};

// A modal hides the rest of the page with `inert` or, as with Zag.js, with aria-hidden; either
// takes it out of the accessibility tree. An open Menu, Select or Dialog is modal, so the
// control that opened it is hidden too until it closes, and a role query, which passes over
// what aria-hidden hides, no longer finds it. A check of the page behind an open overlay holds
// on to the element it found before the overlay opened.
const hiddenFromAssistiveTechnology = (element: Element) =>
  element.closest('[inert], [aria-hidden="true"]') !== null;

// The field of a select is a button that opens a list box, named by the chosen option and the
// label, as in these libraries, or a combobox named by the label, as in the ARIA pattern for a
// select-only combobox. Either name holds the label.
const selectField = (label: string) =>
  page
    .getByRole("button", { name: label, exact: false })
    .or(page.getByRole("combobox", { name: label, exact: false }));

// A native range input reports its value as its value, an element with the slider role as
// aria-valuenow. Either is what assistive technology reads out.
const sliderValue = (locator: Locator) => {
  const element = locator.element();
  return element instanceof HTMLInputElement
    ? element.value
    : element.getAttribute("aria-valuenow");
};

// The field of a date picker is a button named by the chosen day and the label, as a Select's
// field is.
const dateField = (label: string) => page.getByRole("button", { name: label, exact: false });

// A day of the open calendar, by its long English name ("March 10, 2026"), which the weekday
// comes before.
const day = (name: string) => page.getByRole("grid").getByRole("button", { name, exact: false });

/** The name of the day of the open calendar that has the focus, or null. */
const focusedDay = () => {
  const element = document.activeElement;
  return element?.closest('[role="grid"]') ? element.getAttribute("aria-label") : null;
};

// A day of the open range calendar by its long English name, in whichever month's grid holds
// it.
const rangeDay = (name: string) =>
  page.getByRole("dialog").getByRole("button", { name, exact: false });

const rangeCell = (name: string) => page.getByRole("gridcell", { name, exact: false });

/** The names of the grids of the open calendar, one for each month it shows. */
const gridNames = () =>
  [...document.querySelectorAll('[role="grid"]')]
    .filter((grid) => grid.checkVisibility())
    .map((grid) => grid.getAttribute("aria-label"));

/**
 * The numbers of the selected days in the open calendar's grid of `month`. The days of the
 * months around it are in its grid too, hidden, and left out.
 */
const selectedDays = (month = "March 2026") => {
  const grid = [...document.querySelectorAll('[role="grid"]')].find(
    (element) => element.checkVisibility() && element.getAttribute("aria-label") === month,
  );
  return [...(grid?.querySelectorAll('[role="gridcell"][aria-selected="true"]') ?? [])]
    .filter((cell) => cell.firstElementChild?.checkVisibility({ visibilityProperty: true }))
    .map((cell) => Number(cell.textContent));
};

/**
 * Runs `check` in a window wide enough for a calendar of two months side by side, and puts the
 * window back after it.
 */
async function wide(check: () => Promise<void>) {
  const { innerWidth, innerHeight } = window;
  await page.viewport(1024, 768);
  try {
    await check();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
}

/**
 * Runs `check` with the page's clock on `now` (local time), which `setNow` moves, so that what a
 * check expects of today does not depend on the day it runs. Only the date is faked: timers run
 * as they do.
 */
async function onDay(now: Date, check: (setNow: (now: Date) => void) => Promise<void>) {
  vi.useFakeTimers({ now, toFake: ["Date"], shouldAdvanceTime: true });
  try {
    await check((next) => vi.setSystemTime(next));
  } finally {
    vi.useRealTimers();
  }
}

export function describeBehavior(mount: Mount) {
  // A field or a switch is controlled: it shows the value its owner gives it, so one whose owner
  // does not take a change goes on showing the old value. A native input changes on its own, and
  // a framework that writes the value only when it changes leaves the edit there.
  describe("Controlled values", () => {
    test("a field shows what is typed into it once its owner takes it", async () => {
      await mount("controlled");
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await userEvent.keyboard("ada@example.com");
      await expect.element(email).toHaveValue("ada@example.com");
    });

    test("a control whose owner keeps its value goes on showing that value", async () => {
      await mount("controlled");
      const name = page.getByRole("textbox", { name: "Project name" });
      await name.click();
      await userEvent.keyboard(" draft");
      await expect.element(name).toHaveValue(KEPT);
      const off = page.getByRole("switch", { name: "Off" });
      await page.getByText("Off").click();
      await expect.element(off).not.toBeChecked();
      await userEvent.keyboard(" ");
      await expect.element(off).not.toBeChecked();
    });

    // A reset sets each field to its default value: the `value` attribute of an input, the
    // text of a text area, the `checked` attribute of a checkbox or a radio. A library that
    // writes only the value leaves them empty, and a reset would clear the fields without
    // telling their owners. (React writes the `checked` attribute only at first, so a control
    // changed since then goes back to its first state; these controls do not change.)
    test("a form's reset leaves each control showing the value its owner gives it", async () => {
      await mount("controlled");
      const email = page.getByRole("textbox", { name: "Email" });
      await email.click();
      await userEvent.keyboard("ada@example.com");
      await expect.element(email).toHaveValue("ada@example.com");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(email).toHaveValue("ada@example.com");
      await expect.element(page.getByRole("textbox", { name: "Project name" })).toHaveValue(KEPT);
      await expect.element(page.getByRole("textbox", { name: "Notes" })).toHaveValue(KEPT_NOTES);
      await expect.element(page.getByRole("switch", { name: "Off" })).not.toBeChecked();
      await expect.element(page.getByRole("checkbox", { name: "On" })).toBeChecked();
      await expect.element(page.getByRole("radio", { name: "Express" })).toBeChecked();
    });
  });

  describe("Switch and Checkbox", () => {
    test("a press on the label toggles the control", async () => {
      await mount("selection");
      const notifications = page.getByRole("switch", { name: "Notifications" });
      const remember = page.getByRole("checkbox", { name: "Remember me" });
      await expect.element(notifications).toBeChecked();
      await page.getByText("Notifications").click();
      await expect.element(notifications).not.toBeChecked();
      await expect.element(remember).toBeChecked();
      await page.getByText("Remember me").click();
      await expect.element(remember).not.toBeChecked();
    });

    test("Space toggles the focused control, and Tab passes over a disabled one", async () => {
      await mount("selection");
      const notifications = page.getByRole("switch", { name: "Notifications" });
      const remember = page.getByRole("checkbox", { name: "Remember me" });
      await userEvent.tab();
      await expect.element(notifications).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(notifications).not.toBeChecked();
      await userEvent.tab();
      await expect.element(remember).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(remember).not.toBeChecked();
    });

    test("an indeterminate checkbox is mixed and shows a dash until the app clears it", async () => {
      await mount("indeterminate");
      const all = page.getByRole("checkbox", { name: "All", exact: true });
      const email = page.getByRole("checkbox", { name: "Email" });
      const texts = page.getByRole("checkbox", { name: "Text messages" });
      const mark = (box: Locator) =>
        box.element().closest("label")?.querySelector("svg path")?.getAttribute("d");
      await expect.element(all).toBePartiallyChecked();
      expect(mark(all)).toBe(CHECKBOX_DASH);
      // The input is hidden under its box, so a person presses the label, or the box.
      await page.getByText("All", { exact: true }).click();
      await expect.element(all).toBeChecked();
      await expect.element(all).not.toBePartiallyChecked();
      expect(mark(all)).toBe(CHECKBOX_MARK);
      await expect.element(email).toBeChecked();
      await expect.element(texts).toBeChecked();
      await page.getByText("Email").click();
      await expect.element(all).toBePartiallyChecked();
      await expect.element(all).not.toBeChecked();
      // From the keyboard too: Space checks the whole group.
      all.element().focus();
      await userEvent.keyboard(" ");
      await expect.element(email).toBeChecked();
      await expect.element(all).not.toBePartiallyChecked();
    });

    test("a checkbox stays mixed while the app keeps it so", async () => {
      await mount("indeterminate");
      const kept = page.getByRole("checkbox", { name: "Kept" });
      await expect.element(kept).toBePartiallyChecked();
      await page.getByText("Kept").click();
      await expect.element(kept).toBePartiallyChecked();
      await expect.element(kept).not.toBeChecked();
    });

    test("a disabled control keeps its state", async () => {
      await mount("selection");
      const locked = page.getByRole("switch", { name: "Locked" });
      await expect.element(locked).toBeDisabled();
      // Forced: without it, the click waits for the control to become enabled.
      await page.getByText("Locked").click({ force: true });
      await expect.element(locked).toBeChecked();
      await expect.element(page.getByRole("checkbox", { name: "Unchecked" })).toBeDisabled();
    });
  });

  describe("RadioGroup", () => {
    test("the group is named by its legend and the chosen option is checked", async () => {
      await mount("radio-group");
      const delivery = page.getByRole("radiogroup", { name: "Delivery" });
      await expect.element(delivery).toBeVisible();
      await expect.element(delivery.getByRole("radio", { name: "Standard" })).toBeChecked();
      await expect.element(delivery.getByRole("radio", { name: "Express" })).not.toBeChecked();
    });

    test("the arrow keys move the choice", async () => {
      await mount("radio-group");
      const radio = (name: string) => page.getByRole("radio", { name });
      await userEvent.tab();
      await expect.element(radio("Standard")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(radio("Express")).toHaveFocus();
      await expect.element(radio("Express")).toBeChecked();
      await expect.element(radio("Standard")).not.toBeChecked();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(radio("Pick up in a store")).toBeChecked();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(radio("Express")).toBeChecked();
    });

    test("Tab leaves the group in one step, and a choice clears the error", async () => {
      await mount("radio-group");
      await expect.element(page.getByText(SIZE_ERROR)).toBeVisible();
      await userEvent.tab();
      await userEvent.tab();
      const small = page.getByRole("radio", { name: "Small" });
      await expect.element(small).toHaveFocus();
      await userEvent.keyboard(" ");
      await expect.element(small).toBeChecked();
      await expect.element(page.getByText(SIZE_ERROR)).not.toBeInTheDocument();
    });
  });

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
      await userEvent.tab();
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

  describe("Link", () => {
    test("a link is named by its text, and an external one opens in a new tab", async () => {
      await mount("link");
      const inPage = page.getByRole("link", { name: LINKS.page, exact: true });
      await expect.element(inPage).toHaveAttribute("href", "#top");
      await expect.element(inPage).not.toHaveAttribute("target");
      const external = page.getByRole("link", { name: LINKS.external, exact: true });
      await expect.element(external).toHaveAttribute("target", "_blank");
      // The new tab must not reach back to this page through window.opener.
      expect(external.element().getAttribute("rel")?.split(/\s+/)).toContain("noopener");
      // The icon after the text is decoration: the text alone names the link.
      const icon = external.element().querySelector("svg");
      expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    test("a link without an address calls onPress, from the pointer and the keyboard", async () => {
      await mount("link");
      const action = page.getByRole("link", { name: LINKS.action, exact: true });
      await userEvent.tab();
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(action).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Presses: 1")).toBeVisible();
      await action.click();
      await expect.element(page.getByText("Presses: 2")).toBeVisible();
    });

    test("a disabled link is reported as unavailable, takes no focus and ignores presses", async () => {
      await mount("link");
      const disabled = page.getByRole("link", { name: LINKS.disabled, exact: true });
      await expect.element(disabled).toHaveAttribute("aria-disabled", "true");
      await expect.element(disabled).not.toHaveAttribute("href");
      for (let step = 0; step < 4; step += 1) await userEvent.tab();
      await expect.element(page.getByRole("button", { name: "After" })).toHaveFocus();
      // Forced: without it, the click waits for the link to become enabled.
      await disabled.click({ force: true });
      await expect.element(page.getByText("Presses: 0")).toBeVisible();
    });
  });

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
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(projects).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Moved: 1")).toBeVisible();
      await projects.click();
      await expect.element(page.getByText("Moved: 2")).toBeVisible();
    });
  });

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

  describe("Pagination", () => {
    // The buttons of a pagination, by the names a person hears, in order.
    const names = (nav: Locator) =>
      nav
        .getByRole("button")
        .elements()
        .map((button) => button.getAttribute("aria-label") ?? button.textContent?.trim());

    test("a pagination is a landmark of the steps and the pages, with the page shown current", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await expect.element(nav).toBeVisible();
      expect(names(nav)).toEqual([
        DEFAULT_LABELS.previousPage,
        "1",
        "2",
        "3",
        "12",
        DEFAULT_LABELS.nextPage,
      ]);
      await expect
        .element(nav.getByRole("button", { name: "1", exact: true }))
        .toHaveAttribute("aria-current", "page");
      // Nothing before the first page, so the step back is unavailable, though it can be reached.
      const previous = nav.getByRole("button", { name: DEFAULT_LABELS.previousPage });
      await expect.element(previous).toHaveAttribute("aria-disabled", "true");
      expect(previous.element().hasAttribute("disabled")).toBe(false);
      // The ellipsis and the chevrons are decoration.
      const gap = nav.element().querySelector(".acme-pagination__gap");
      expect(gap?.getAttribute("aria-hidden")).toBe("true");
      for (const icon of nav.element().querySelectorAll("svg")) {
        expect(icon.getAttribute("aria-hidden")).toBe("true");
      }
    });

    test("a page and the steps change the page, and the pages around it follow", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await nav.getByRole("button", { name: "3", exact: true }).click();
      await expect.element(page.getByText("Showing page 3")).toBeVisible();
      await nav.getByRole("button", { name: DEFAULT_LABELS.nextPage }).click();
      await expect.element(page.getByText("Showing page 4")).toBeVisible();
      expect(names(nav)).toEqual([
        DEFAULT_LABELS.previousPage,
        "1",
        "4",
        "12",
        DEFAULT_LABELS.nextPage,
      ]);
      await expect
        .element(nav.getByRole("button", { name: "4", exact: true }))
        .toHaveAttribute("aria-current", "page");
      await nav.getByRole("button", { name: DEFAULT_LABELS.previousPage }).click();
      await expect.element(page.getByText("Showing page 3")).toBeVisible();
    });

    test("the step on keeps the focus at the last page, and does nothing there", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: DEFAULT_LABELS.pagination });
      await nav.getByRole("button", { name: "12", exact: true }).click();
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      const next = nav.getByRole("button", { name: DEFAULT_LABELS.nextPage });
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      await nav.getByRole("button", { name: DEFAULT_LABELS.previousPage }).click();
      await expect.element(page.getByText("Showing page 11")).toBeVisible();
      // From the keyboard: the step on, then pressed again at the end.
      next.element().focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      await expect.element(next).toHaveFocus();
      await expect.element(next).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
      // The page shown is not a way anywhere else.
      await nav.getByRole("button", { name: "12", exact: true }).click();
      await expect.element(page.getByText("Showing page 12")).toBeVisible();
    });

    test("a pagination whose owner keeps its page stays on it", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: "Kept" });
      await nav.getByRole("button", { name: "3", exact: true }).click();
      await expect
        .element(nav.getByRole("button", { name: "2", exact: true }))
        .toHaveAttribute("aria-current", "page");
    });

    test("a pagination with no value keeps its own, from its default, with its own step names", async () => {
      await mount("pagination");
      const nav = page.getByRole("navigation", { name: "Own" });
      expect(names(nav)).toEqual(["Back", "1", "6", "7", "8", "On"]);
      await expect
        .element(nav.getByRole("button", { name: "On" }))
        .toHaveAttribute("aria-disabled", "true");
      await nav.getByRole("button", { name: "Back" }).click();
      await expect
        .element(nav.getByRole("button", { name: "7", exact: true }))
        .toHaveAttribute("aria-current", "page");
    });
  });

  describe("Menu", () => {
    test("the trigger opens the menu and reports that it is open", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      await expect.element(trigger).toBeVisible();
      // `true` and `menu` both say that the control opens a menu.
      expect(trigger.element().getAttribute("aria-haspopup")).toMatch(/^(true|menu)$/);
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      const button = trigger.element();
      await trigger.click();
      // Named by the Menu's `label`, not by its trigger.
      const menu = page.getByRole("menu", { name: "Report actions" });
      await expect.element(menu).toBeVisible();
      await expect.element(button).toHaveAttribute("aria-expanded", "true");
      await expect
        .element(menu.getByRole("menuitem", { name: "Share" }))
        .toHaveAttribute("aria-disabled", "true");
    });

    test("the arrow keys pass over a disabled item, and Escape returns focus", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      const item = (name: string) => page.getByRole("menuitem", { name });
      await userEvent.tab();
      await expect.element(trigger).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => isFocused(item("Rename"))).toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(item("Duplicate"))).toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(item("Delete"))).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
    });

    test("choosing an item runs it, closes the menu and returns focus", async () => {
      await mount("menu");
      const trigger = page.getByRole("button", { name: "Actions" });
      await trigger.click();
      await page.getByRole("menuitem", { name: "Duplicate" }).click();
      await expect.element(page.getByText("Chose Duplicate.")).toBeVisible();
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
    });
  });

  describe("Popover", () => {
    test("the trigger opens a dialog named by its title, and the focus moves into it", async () => {
      await mount("popover");
      const trigger = page.getByRole("button", { name: "Share", exact: true });
      await expect.element(trigger).toHaveAttribute("aria-haspopup", "dialog");
      await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      const popover = page.getByRole("dialog", { name: "Share the report" });
      await expect.element(popover).toBeVisible();
      await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText("Sharing.")).toBeVisible();
      // Not modal: the page behind stays in the accessibility tree.
      expect(popover.element().getAttribute("aria-modal")).not.toBe("true");
      await expect.poll(() => popover.element().contains(document.activeElement)).toBe(true);
      // The close button is named by the `close` label.
      await expect.element(popover.getByRole("button", { name: "Close" })).toBeVisible();
    });

    test("Escape, the close button and a press outside close it, and the focus goes back", async () => {
      await mount("popover");
      const trigger = page.getByRole("button", { name: "Share", exact: true });
      const dialog = () => page.getByRole("dialog");
      await trigger.click();
      await expect.element(dialog()).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
      await expect.element(page.getByText("Not sharing.")).toBeVisible();
      await trigger.click();
      await page.getByRole("button", { name: "Close" }).click();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(trigger).toHaveFocus();
      await trigger.click();
      await expect.element(dialog()).toBeVisible();
      // A press on the page behind it, in a corner the popover does not reach.
      await userEvent.click(document.documentElement, {
        position: { x: window.innerWidth - 4, y: window.innerHeight - 4 },
      });
      await expect.element(dialog()).not.toBeInTheDocument();
      await trigger.click();
      await page.getByRole("button", { name: "Copy the link" }).click();
      await expect.element(dialog()).not.toBeInTheDocument();
      await expect.element(page.getByText("Not sharing, copied.")).toBeVisible();
    });

    test("one its owner keeps shut stays shut, and one of its own opens and closes", async () => {
      await mount("popover");
      await page.getByRole("button", { name: "Kept shut" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      const about = page.getByRole("button", { name: "About due dates" });
      await about.click();
      const popover = page.getByRole("dialog", { name: "Due dates" });
      await expect.element(popover).toBeVisible();
      await expect.element(popover.getByText("A report is due on Friday.")).toBeVisible();
      await popover.getByRole("button", { name: "Hide" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await expect.element(about).toHaveFocus();
    });
  });

  describe("Select", () => {
    test("a press opens the list, and choosing an option shows it in the field", async () => {
      await mount("select");
      const plan = selectField("Plan");
      await expect.element(plan).toHaveTextContent("Team");
      await expect.element(plan).toHaveAttribute("aria-haspopup", "listbox");
      const field = plan.element();
      await plan.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.element(field).toHaveAttribute("aria-expanded", "true");
      // Named by its label alone, as the field shows it, and described by its help line.
      const team = list.getByRole("option", { name: "Team", exact: true });
      await expect.element(team).toHaveAttribute("aria-selected", "true");
      await expect.element(team).toHaveAccessibleDescription("Up to 20 people");
      await list.getByRole("option", { name: "Business", exact: true }).click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(plan).toHaveTextContent("Business");
      await expect.element(plan).toHaveFocus();
    });

    test("the keyboard opens the list, typing jumps to an option and Enter chooses it", async () => {
      await mount("select");
      const country = selectField("Country");
      await expect.element(country).toHaveTextContent(COUNTRY_PLACEHOLDER);
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(country).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("j");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Japan" }))).toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(country).toHaveTextContent("Japan");
    });

    test("with multiple, each choice adds or takes away an option, and the list stays", async () => {
      await mount("select");
      const days = selectField("Reminder days");
      await expect.element(days).toHaveTextContent("Monday, Thursday");
      await days.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toHaveAttribute("aria-multiselectable", "true");
      await list.getByRole("option", { name: "Tuesday" }).click();
      await expect.element(list).toBeVisible();
      await expect
        .element(list.getByRole("option", { name: "Tuesday" }))
        .toHaveAttribute("aria-selected", "true");
      // In the options' order, whatever order they were chosen in.
      await expect.element(page.getByText("Days: mon tue thu")).toBeVisible();
      await list.getByRole("option", { name: "Monday" }).click();
      await expect
        .element(list.getByRole("option", { name: "Monday" }))
        .toHaveAttribute("aria-selected", "false");
      await expect.element(page.getByText("Days: tue thu")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(days).toHaveTextContent("Tuesday, Thursday");
      await expect.element(days).toHaveFocus();
    });

    test("with multiple, Enter chooses the option in focus and keeps the list", async () => {
      await mount("select");
      const days = selectField("Reminder days");
      await days.click();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("w");
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "Wednesday" })))
        .toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Days: mon wed thu")).toBeVisible();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("Days: mon thu")).toBeVisible();
    });

    test("Escape closes the list without choosing", async () => {
      await mount("select");
      const plan = selectField("Plan");
      await plan.click();
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("{ArrowDown}");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(plan).toHaveTextContent("Team");
      await expect.element(plan).toHaveFocus();
    });
  });

  describe("Combobox", () => {
    const options = () =>
      page
        .getByRole("option")
        .elements()
        .map((option) => option.textContent?.trim());

    test("typing narrows the list, those that start with it first, and Enter chooses the first", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await expect.element(city).toHaveValue("Lisbon");
      await city.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      await expect.element(city).toHaveAttribute("aria-expanded", "true");
      // Every option until something is typed, the chosen one selected.
      expect(options()).toHaveLength(8);
      await expect
        .element(list.getByRole("option", { name: "Lisbon" }))
        .toHaveAttribute("aria-selected", "true");
      await city.fill("sa");
      // Without the accent typed, and those that only hold it after the one that starts with it.
      await expect.poll(options).toEqual(["São Paulo", "Busan", "Osaka"]);
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "São Paulo" })))
        .toBe(true);
      await expect.element(city).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(list).not.toBeInTheDocument();
      await expect.element(city).toHaveValue("São Paulo");
      await expect.element(page.getByText("City: sao-paulo")).toBeVisible();
      // The list opens on every option again.
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(list).toBeVisible();
      expect(options()).toHaveLength(8);
    });

    test("the arrow keys move the highlight while the focus stays in the field", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await city.fill("s");
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: "São Paulo" })))
        .toBe(true);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(() => isFocused(page.getByRole("option", { name: "Seoul" }))).toBe(true);
      await expect.element(city).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByText("City: seoul")).toBeVisible();
      await expect.element(city).toHaveValue("Seoul");
    });

    test("when nothing matches the list says so, and leaving the field puts back the choice", async () => {
      await mount("combobox");
      const city = page.getByRole("combobox", { name: "City" });
      await city.fill("tokyo");
      await expect
        .element(page.getByRole("status").filter({ hasText: "No matches" }))
        .toBeVisible();
      expect(options()).toHaveLength(0);
      // Leaving while the list is open, and after Escape has closed it.
      await userEvent.tab();
      await expect.element(city).toHaveValue("Lisbon");
      await city.fill("tokyo");
      await userEvent.keyboard("{Escape}");
      await userEvent.tab();
      await expect.element(city).toHaveValue("Lisbon");
      await expect.element(page.getByText("City: lisbon")).toBeVisible();
    });

    test("a press on an option chooses it, and one that keeps its own goes back with its form", async () => {
      await mount("combobox");
      const home = page.getByRole("combobox", { name: "Home city" });
      await expect.element(home).toHaveValue("Seoul");
      await home.click();
      await page.getByRole("option", { name: "Busan" }).click();
      await expect.element(home).toHaveValue("Busan");
      // A form submits the option's value, not its label.
      const form = home.element().closest("form") as HTMLFormElement;
      expect(new FormData(form).get("home")).toBe("busan");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(home).toHaveValue("Seoul");
      expect(new FormData(form).get("home")).toBe("seoul");
    });
  });

  describe("TimePicker", () => {
    // ICU writes a narrow no-break space before the day period, which `\s` matches.
    const time = (text: string) => new RegExp(`^${text.replace(" ", "\\s")}$`);
    // What a field shows, with its spaces made plain.
    const shown = (field: Locator) =>
      (field.element().textContent ?? "").replace(/\s+/g, " ").trim();

    test("a press opens the times with the chosen one selected, and choosing one shows it", async () => {
      await mount("time-picker");
      const reminder = selectField("Reminder time");
      await expect.poll(() => shown(reminder)).toBe("9:30 AM");
      await expect.element(reminder).toHaveAttribute("aria-haspopup", "listbox");
      await reminder.click();
      const list = page.getByRole("listbox");
      await expect.element(list).toBeVisible();
      const chosen = list.getByRole("option", { name: time("9:30 AM") });
      await expect.element(chosen).toHaveAttribute("aria-selected", "true");
      await expect.element(chosen).toBeInViewport();
      await list.getByRole("option", { name: time("10:00 AM") }).click();
      await expect.element(list).not.toBeInTheDocument();
      await expect.poll(() => shown(reminder)).toBe("10:00 AM");
      await expect.element(reminder).toHaveFocus();
      // The app gets the time on a 24-hour clock, whatever the locale shows.
      await expect.element(page.getByText("Time: 10:00")).toBeVisible();
    });

    test("the list runs from min to max, step minutes apart", async () => {
      await mount("time-picker");
      await selectField("Reminder time").click();
      const options = page.getByRole("listbox").getByRole("option").elements();
      expect(options).toHaveLength(25);
      expect(options[0]?.textContent?.trim()).toMatch(time("8:00 AM"));
      expect(options[1]?.textContent?.trim()).toMatch(time("8:30 AM"));
      expect(options.at(-1)?.textContent?.trim()).toMatch(time("8:00 PM"));
    });

    test("typing the hour jumps to it, and Enter chooses it", async () => {
      await mount("time-picker");
      const reminder = selectField("Reminder time");
      await userEvent.tab();
      await expect.element(reminder).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(page.getByRole("listbox")).toBeVisible();
      await userEvent.keyboard("2");
      await expect
        .poll(() => isFocused(page.getByRole("option", { name: time("2:00 PM") })))
        .toBe(true);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
      await expect.element(page.getByText("Time: 14:00")).toBeVisible();
    });

    test("one that keeps its own submits HH:MM with its form, and goes back on reset", async () => {
      await mount("time-picker");
      const wake = selectField("Wake-up time");
      await expect.poll(() => shown(wake)).toBe("7:00 AM");
      await wake.click();
      await page.getByRole("option", { name: time("7:15 AM") }).click();
      await expect.poll(() => shown(wake)).toBe("7:15 AM");
      const form = wake.element().closest("form") as HTMLFormElement;
      expect(new FormData(form).get("wake")).toBe("07:15");
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.poll(() => shown(wake)).toBe("7:00 AM");
      expect(new FormData(form).get("wake")).toBe("07:00");
    });
  });

  describe("DatePicker", () => {
    test("a press opens the month of the chosen day, and choosing a day shows it", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await expect.element(due).toHaveTextContent("Mar 10, 2026");
      await expect.element(due).toHaveAttribute("aria-haspopup", "dialog");
      await expect.element(due).toHaveAttribute("aria-expanded", "false");
      const field = due.element();
      await due.click();
      const grid = page.getByRole("grid");
      await expect.element(grid).toBeVisible();
      await expect.element(grid).toHaveAccessibleName(/March 2026/);
      const dialog = page.getByRole("dialog", { name: "Due date" });
      await expect.element(dialog).toBeVisible();
      expect(field.getAttribute("aria-expanded")).toBe("true");
      // Named by what the page shows alone: a name of the toolkit's own would be in English.
      expect(field.hasAttribute("aria-label")).toBe(false);
      expect(dialog.element().hasAttribute("aria-label")).toBe(false);
      await expect
        .element(page.getByRole("gridcell", { name: "March 10, 2026", exact: false }))
        .toHaveAttribute("aria-selected", "true");
      await day("March 20, 2026").click();
      await expect.element(grid).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 20, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("the arrow keys, Page Up and Down, Home and End move the focused day", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await userEvent.tab();
      await expect.element(due).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).toBeVisible();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(focusedDay).toMatch(/March 11, 2026/);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(focusedDay).toMatch(/March 18, 2026/);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(focusedDay).toMatch(/March 17, 2026/);
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 10, 2026/);
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/April 2026/);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{End}");
      await expect.poll(focusedDay).toMatch(/March 31, 2026/);
      await userEvent.keyboard("{Home}");
      // The first day of the month, held at the minimum.
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{ArrowRight}");
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 6, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("days before the minimum cannot be chosen, and Escape closes without choosing", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      await expect
        .element(page.getByRole("gridcell", { name: "March 4, 2026", exact: false }))
        .toHaveAttribute("aria-disabled", "true");
      // Forced: without it, the click waits for the day to take presses.
      await day("March 4, 2026").click({ force: true });
      await expect.element(page.getByRole("grid")).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(due).toHaveTextContent("Mar 10, 2026");
      await expect.element(due).toHaveFocus();
    });

    test("the error describes the field until a day is chosen, and a disabled one stays shut", async () => {
      await mount("date-picker");
      const start = dateField("Start date");
      await expect.element(start).toHaveTextContent(START_PLACEHOLDER);
      await expect.element(start).toHaveAccessibleDescription(START_ERROR);
      await start.click();
      await expect.element(page.getByRole("grid")).toBeVisible();
      // Today, whatever day the checks run on.
      await expect.poll(focusedDay).not.toBeNull();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(page.getByText(START_ERROR)).not.toBeInTheDocument();
      await expect.element(start).not.toHaveTextContent(START_PLACEHOLDER);
      await expect.element(dateField("Locked")).toBeDisabled();
    });

    test("Tab stays in the open calendar, and the page behind is hidden from assistive technology", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      const behind = dateField("Start date").element();
      await due.click();
      const calendar = page.getByRole("dialog");
      await expect.element(calendar).toBeVisible();
      await expect.poll(() => holdsFocus(calendar)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await userEvent.tab();
        expect(holdsFocus(calendar)).toBe(true);
      }
      await userEvent.tab({ shift: true });
      expect(holdsFocus(calendar)).toBe(true);
      expect(hiddenFromAssistiveTechnology(behind)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(calendar).not.toBeInTheDocument();
      await expect.poll(() => hiddenFromAssistiveTechnology(behind)).toBe(false);
      await expect.element(due).toHaveFocus();
    });

    test("a month button disabled at min or max hands the focus to the focused day", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      const calendar = page.getByRole("dialog");
      const next = calendar.getByRole("button", { name: "Next month" });
      const previous = calendar.getByRole("button", { name: "Previous month" });
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      // From the day to the one month button that can be pressed in March.
      await userEvent.tab();
      await expect.element(next).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/April 2026/);
      await expect.element(next).toBeDisabled();
      await expect.poll(focusedDay).toMatch(/April 10, 2026/);
      await previous.click();
      await expect.element(page.getByRole("grid")).toHaveAccessibleName(/March 2026/);
      await expect.element(previous).toBeDisabled();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.tab();
      expect(holdsFocus(calendar)).toBe(true);
    });

    test("moves past min or max stop at them", async () => {
      await mount("date-picker");
      const due = dateField("Due date");
      await due.click();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 20, 2026/);
      await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
    });

    test("with nothing chosen, each opening starts on today, held between min and max", async () => {
      await onDay(new Date(2026, 10, 14, 12), async (setNow) => {
        await mount("date-picker");
        const review = dateField("Review date");
        const grid = page.getByRole("grid");
        await review.click();
        await expect.element(grid).toHaveAccessibleName(/April 2026/);
        await expect.poll(focusedDay).toMatch(/April 20, 2026/);
        await userEvent.keyboard("{Escape}");
        await expect.element(grid).not.toBeInTheDocument();
        setNow(new Date(2026, 0, 2, 12));
        await review.click();
        await expect.element(grid).toHaveAccessibleName(/March 2026/);
        await expect.poll(focusedDay).toMatch(/March 5, 2026/);
        await userEvent.keyboard("{Escape}");
        await expect.element(grid).not.toBeInTheDocument();
        setNow(new Date(2026, 2, 20, 12));
        await review.click();
        await expect.poll(focusedDay).toMatch(/March 20, 2026/);
        await expect
          .element(page.getByRole("gridcell", { name: "March 20, 2026", exact: false }))
          .toHaveAttribute("aria-current", "date");
      });
    });
  });

  describe("DateRangePicker", () => {
    test("a press opens the start's month and shows the range, its ends named", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      await expect.element(stay).toHaveTextContent("Mar 10 – 14, 2026");
      await expect.element(stay).toHaveAttribute("aria-haspopup", "dialog");
      await stay.click();
      const grid = page.getByRole("grid");
      await expect.element(grid).toHaveAccessibleName("March 2026");
      await expect.element(grid).toHaveAttribute("aria-multiselectable", "true");
      await expect.element(page.getByRole("dialog", { name: "Stay" })).toBeVisible();
      expect(selectedDays()).toEqual([10, 11, 12, 13, 14]);
      await expect.element(rangeCell("Check-in, Tuesday, March 10, 2026")).toBeVisible();
      await expect.element(rangeCell("Check-out, Saturday, March 14, 2026")).toBeVisible();
      await expect.element(page.getByText("Check-in: Mar 10, 2026")).toBeVisible();
      await expect.element(page.getByText("Check-out: Mar 14, 2026")).toBeVisible();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
    });

    test("the first press sets the start, a hover previews the range, the second press ends it", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      const field = stay.element();
      await stay.click();
      const grid = page.getByRole("grid");
      await rangeDay("March 20, 2026").click();
      // The calendar stays, with the start alone; the field keeps the range until the end.
      await expect.element(grid).toBeVisible();
      expect(selectedDays()).toEqual([20]);
      await expect.element(rangeCell("Check-in, Friday, March 20, 2026")).toBeVisible();
      await expect.element(page.getByText("Check-out: –")).toBeVisible();
      expect(field.textContent).toMatch(/Mar 10\s–\s14, 2026/);
      await userEvent.hover(rangeDay("March 25, 2026"));
      await expect.poll(() => selectedDays()).toEqual([20, 21, 22, 23, 24, 25]);
      // A day before the start previews nothing: a press there starts again.
      await userEvent.hover(rangeDay("March 16, 2026"));
      await expect.poll(() => selectedDays()).toEqual([20]);
      await userEvent.hover(rangeDay("March 25, 2026"));
      await expect.poll(() => selectedDays()).toEqual([20, 21, 22, 23, 24, 25]);
      await rangeDay("March 25, 2026").click();
      await expect.element(grid).not.toBeInTheDocument();
      await expect.element(stay).toHaveTextContent("Mar 20 – 25, 2026");
      await expect.element(stay).toHaveFocus();
    });

    test("a press before the start starts again from there", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      await stay.click();
      await rangeDay("March 20, 2026").click();
      await rangeDay("March 15, 2026").click();
      await expect.element(page.getByRole("grid")).toBeVisible();
      expect(selectedDays()).toEqual([15]);
      await expect.element(rangeCell("Check-in, Sunday, March 15, 2026")).toBeVisible();
      await rangeDay("March 18, 2026").click();
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(stay).toHaveTextContent("Mar 15 – 18, 2026");
    });

    test("an end shorter than minLength or longer than maxLength cannot be chosen", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      await stay.click();
      // Over the whole range, a press starts a new one.
      await rangeDay("March 10, 2026").click();
      expect(selectedDays()).toEqual([10]);
      // The start itself and one night are too short, fifteen nights too long.
      for (const name of [
        "Check-in, Tuesday, March 10, 2026",
        "March 11, 2026",
        "March 25, 2026",
      ]) {
        await expect.element(rangeCell(name)).toHaveAttribute("aria-disabled", "true");
      }
      for (const name of ["March 12, 2026", "March 24, 2026"]) {
        await expect.element(rangeCell(name)).not.toHaveAttribute("aria-disabled", "true");
      }
      // Forced: without it, the click waits for the day to take presses.
      for (const name of ["March 10, 2026", "March 11, 2026", "March 25, 2026"]) {
        await rangeDay(name).click({ force: true });
      }
      await expect.element(page.getByRole("grid")).toBeVisible();
      expect(selectedDays()).toEqual([10]);
      await rangeDay("March 12, 2026").click();
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(stay).toHaveTextContent("Mar 10 – 12, 2026");
    });

    test("without a minimum length, the same day twice is a range of one day", async () => {
      await onDay(new Date(2026, 10, 16, 12), async () => {
        await mount("date-range-picker");
        const leave = dateField("Leave");
        await expect.element(leave).toHaveTextContent(LEAVE_PLACEHOLDER);
        await expect.element(leave).toHaveAccessibleDescription(LEAVE_ERROR);
        await leave.click();
        await expect.poll(focusedDay).toMatch(/November 16, 2026/);
        await userEvent.keyboard("{Enter}");
        // The focus moves on from the start, as after any start; back to it.
        await expect.poll(focusedDay).toMatch(/November 17, 2026/);
        await userEvent.keyboard("{ArrowLeft}");
        await expect.poll(focusedDay).toBe("Start, Monday, November 16, 2026");
        await userEvent.keyboard("{Enter}");
        await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
        await expect.element(leave).toHaveTextContent("Nov 16, 2026");
        await expect.element(page.getByText(LEAVE_ERROR)).not.toBeInTheDocument();
        await expect.element(dateField("Locked range")).toBeDisabled();
      });
    });

    test("Enter sets the start, the keys preview the end, and Enter ends the range", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      await userEvent.tab();
      await expect.element(stay).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowDown}");
      await expect.poll(focusedDay).toMatch(/March 17, 2026/);
      await userEvent.keyboard("{Enter}");
      // The focus moves on to the next day, and the preview with it.
      await expect.poll(focusedDay).toMatch(/March 18, 2026/);
      await expect.poll(() => selectedDays()).toEqual([17, 18]);
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
      await expect.poll(focusedDay).toMatch(/March 20, 2026/);
      await expect.poll(() => selectedDays()).toEqual([17, 18, 19, 20]);
      await userEvent.keyboard("{PageDown}");
      await expect.element(page.getByRole("grid")).toHaveAccessibleName("April 2026");
      await expect.poll(focusedDay).toMatch(/April 20, 2026/);
      await userEvent.keyboard("{PageUp}");
      await expect.poll(focusedDay).toMatch(/March 20, 2026/);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("grid")).not.toBeInTheDocument();
      await expect.element(stay).toHaveTextContent("Mar 17 – 20, 2026");
      await expect.element(stay).toHaveFocus();
    });

    test("the keys move as in a DatePicker, and stop at min and max", async () => {
      await mount("date-range-picker");
      await dateField("Stay").click();
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{End}");
      await expect.poll(focusedDay).toMatch(/March 31, 2026/);
      await userEvent.keyboard("{Home}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 5, 2026/);
      await userEvent.keyboard("{PageDown}");
      await expect.poll(focusedDay).toMatch(/April 20, 2026/);
      await userEvent.keyboard("{Shift>}{PageUp}{/Shift}");
      await expect.poll(focusedDay).toMatch(/March 5, 2026/);
      await expect.element(rangeCell("March 4, 2026")).toHaveAttribute("aria-disabled", "true");
    });

    test("Escape drops a start alone, and the range opens again as it was", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      const grid = page.getByRole("grid");
      await stay.click();
      await rangeDay("March 20, 2026").click();
      await userEvent.keyboard("{Escape}");
      await expect.element(grid).not.toBeInTheDocument();
      await expect.element(stay).toHaveTextContent("Mar 10 – 14, 2026");
      await expect.element(stay).toHaveFocus();
      await stay.click();
      expect(selectedDays()).toEqual([10, 11, 12, 13, 14]);
      // Over the whole range a hover previews nothing: the next press starts anew.
      await userEvent.hover(rangeDay("March 25, 2026"));
      await expect.poll(() => selectedDays()).toEqual([10, 11, 12, 13, 14]);
      await rangeDay("March 25, 2026").click();
      await expect.element(grid).toBeVisible();
      expect(selectedDays()).toEqual([25]);
      await userEvent.keyboard("{Escape}");
      await expect.element(grid).not.toBeInTheDocument();
      // The same with the keyboard, whose preview is gone too.
      await userEvent.keyboard("{Enter}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      await userEvent.keyboard("{ArrowDown}{Enter}");
      await expect.poll(() => selectedDays()).toEqual([17, 18]);
      await userEvent.keyboard("{Escape}");
      await expect.element(grid).not.toBeInTheDocument();
      await expect.element(stay).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(focusedDay).toMatch(/March 10, 2026/);
      expect(selectedDays()).toEqual([10, 11, 12, 13, 14]);
    });

    test("Tab stays in the open calendar, and the page behind is hidden from assistive technology", async () => {
      await mount("date-range-picker");
      const stay = dateField("Stay");
      const behind = dateField("Other field").element();
      await stay.click();
      const calendar = page.getByRole("dialog");
      await expect.poll(() => holdsFocus(calendar)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await userEvent.tab();
        expect(holdsFocus(calendar)).toBe(true);
      }
      expect(hiddenFromAssistiveTechnology(behind)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.element(calendar).not.toBeInTheDocument();
      await expect.element(stay).toHaveFocus();
    });

    test("where the window is wide, two months: each its own grid, a range across both", async () => {
      await wide(async () => {
        await mount("date-range-picker");
        const stay = dateField("Stay");
        await stay.click();
        await expect.poll(gridNames).toEqual(["March 2026", "April 2026"]);
        await rangeDay("March 28, 2026").click();
        await userEvent.hover(rangeDay("April 3, 2026"));
        await expect.poll(() => selectedDays("April 2026")).toEqual([1, 2, 3]);
        expect(selectedDays("March 2026")).toEqual([28, 29, 30, 31]);
        await rangeDay("April 3, 2026").click();
        await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
        await expect.element(stay).toHaveTextContent("Mar 28 – Apr 3, 2026");
        await stay.click();
        await expect.poll(focusedDay).toMatch(/March 28, 2026/);
        expect(selectedDays("March 2026")).toEqual([28, 29, 30, 31]);
        expect(selectedDays("April 2026")).toEqual([1, 2, 3]);
      });
    });

    test("with two months, Page Down moves a month and a month button both months", async () => {
      await onDay(new Date(2026, 10, 16, 12), async () => {
        await wide(async () => {
          await mount("date-range-picker");
          await dateField("Leave").click();
          await expect.poll(gridNames).toEqual(["November 2026", "December 2026"]);
          await expect.poll(focusedDay).toMatch(/November 16, 2026/);
          await userEvent.keyboard("{PageDown}");
          await expect.poll(focusedDay).toMatch(/December 16, 2026/);
          expect(gridNames()).toEqual(["November 2026", "December 2026"]);
          await userEvent.keyboard("{PageDown}");
          await expect.poll(focusedDay).toMatch(/January 16, 2027/);
          await expect.poll(gridNames).toEqual(["January 2027", "February 2027"]);
          await page.getByRole("button", { name: "Next month" }).click();
          await expect.poll(gridNames).toEqual(["March 2027", "April 2027"]);
        });
      });
    });
  });

  describe("Dialog", () => {
    test("focus moves in and stays in, and Escape closes it and returns focus", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Delete the report" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: CONFIRM.title });
      await expect.element(dialog).toBeVisible();
      await expect.element(dialog).toHaveAccessibleDescription(CONFIRM.description);
      await expect.poll(() => holdsFocus(dialog)).toBe(true);
      for (let step = 0; step < 4; step++) {
        await userEvent.tab();
        expect(holdsFocus(dialog)).toBe(true);
      }
      await userEvent.keyboard("{Escape}");
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });

    test("the page behind is hidden from assistive technology while it is open", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Delete the report" });
      const ask = page.getByRole("button", { name: "Ask" });
      const behind = ask.element();
      await opener.click();
      await expect.element(page.getByRole("dialog")).toBeVisible();
      expect(hiddenFromAssistiveTechnology(behind)).toBe(true);
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      expect(hiddenFromAssistiveTechnology(ask.element())).toBe(false);
      await expect.element(opener).toHaveFocus();
    });

    test("a dialog that is not dismissible ignores Escape and closes on its action", async () => {
      await mount("dialog");
      const opener = page.getByRole("button", { name: "Ask" });
      await opener.click();
      const dialog = page.getByRole("dialog", { name: QUESTION.title });
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await wait(100);
      await expect.element(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Keep" }).click();
      await expect.element(dialog).not.toBeInTheDocument();
      await expect.element(opener).toHaveFocus();
    });
  });

  describe("Slider", () => {
    test("each arrow key moves one step, and Home and End go to the ends", async () => {
      await mount("slider");
      const volume = page.getByRole("slider", { name: "Volume" });
      expect(sliderValue(volume)).toBe("60");
      await userEvent.tab();
      await expect.element(volume).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(volume)).toBe("61");
      await userEvent.keyboard("{ArrowUp}");
      await expect.poll(() => sliderValue(volume)).toBe("62");
      await userEvent.keyboard("{ArrowLeft}");
      await expect.poll(() => sliderValue(volume)).toBe("61");
      await userEvent.keyboard("{End}");
      await expect.poll(() => sliderValue(volume)).toBe("100");
      await userEvent.keyboard("{Home}");
      await expect.poll(() => sliderValue(volume)).toBe("0");
    });

    test("the value snaps to the step, and a disabled slider takes no focus", async () => {
      await mount("slider");
      const fontSize = page.getByRole("slider", { name: "Font size" });
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(fontSize).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(fontSize)).toBe("18");
      await userEvent.keyboard("{End}");
      await expect.poll(() => sliderValue(fontSize)).toBe("24");
      await userEvent.tab();
      expect(holdsFocus(page.getByRole("slider", { name: "Balance" }))).toBe(false);
      expect(sliderValue(page.getByRole("slider", { name: "Balance" }))).toBe("30");
    });
  });

  describe("Accordion", () => {
    test("each title reports whether its body is open, and points at it", async () => {
      await mount("accordion");
      const seats = page.getByRole("button", { name: QUESTIONS[1].title });
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await expect.element(seats).toHaveAttribute("aria-expanded", "true");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
      await expect.element(page.getByText(QUESTIONS[1].content)).toBeVisible();
      await expect.element(page.getByText(QUESTIONS[0].content)).not.toBeVisible();
      const panel = document.getElementById(seats.element().getAttribute("aria-controls") ?? "");
      expect(panel?.textContent).toContain(QUESTIONS[1].content);
    });

    test("opening one item closes the other, unless several may be open", async () => {
      await mount("accordion");
      const button = (name: string) => page.getByRole("button", { name });
      await button(QUESTIONS[0].title).click();
      await expect.element(button(QUESTIONS[0].title)).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
      await expect.element(button(QUESTIONS[1].title)).toHaveAttribute("aria-expanded", "false");
      await button("Privacy").click();
      await expect.element(button("Privacy")).toHaveAttribute("aria-expanded", "true");
      await expect.element(button("Notifications")).toHaveAttribute("aria-expanded", "true");
    });

    test("Enter and Space toggle the focused item", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      await userEvent.tab();
      await expect.element(cancel).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard(" ");
      await expect.element(cancel).toHaveAttribute("aria-expanded", "false");
    });

    test("a click with no press before it toggles an item that does not have focus", async () => {
      await mount("accordion");
      const cancel = page.getByRole("button", { name: QUESTIONS[0].title });
      const title = cancel.element();
      expect(holdsFocus(cancel)).toBe(false);
      // As from a script, a voice command or other assistive technology.
      if (title instanceof HTMLElement) title.click();
      await expect.element(cancel).toHaveAttribute("aria-expanded", "true");
      await expect.element(page.getByText(QUESTIONS[0].content)).toBeVisible();
    });
  });

  describe("Tooltip", () => {
    test("keyboard focus shows it at once, it describes the control, and Escape hides it", async () => {
      await mount("tooltip");
      const search = page.getByRole("button", { name: "Search" });
      await userEvent.tab();
      await expect.element(search).toHaveFocus();
      const tooltip = page.getByRole("tooltip");
      await expect.element(tooltip).toBeVisible();
      await expect.element(tooltip).toMatchTextContent(/^Search\s*⌘K$/);
      await expect.element(search).toHaveAccessibleDescription(/Search/);
      await userEvent.keyboard("{Escape}");
      await expect.element(tooltip).not.toBeInTheDocument();
      await expect.element(search).toHaveFocus();
    });

    test("the pointer resting on the control shows it, and leaving hides it", async () => {
      await mount("tooltip");
      // A person's pointer crosses the page before it reaches a control, and a tooltip may
      // wait for the pointer to move before it shows for a hover.
      await page.getByRole("button", { name: "Search" }).hover();
      await page.getByRole("button", { name: "Export" }).hover();
      const tooltip = page.getByRole("tooltip", { name: "Export as a spreadsheet" });
      await expect.element(tooltip, { timeout: 3000 }).toBeVisible();
      await userEvent.unhover(page.getByRole("button", { name: "Export" }));
      await expect.element(tooltip).not.toBeInTheDocument();
    });
  });

  describe("Labels", () => {
    test("a component names its parts with the closest Labels, and its own label wins", async () => {
      await mount("labels");
      const dismiss = (message: string) =>
        page.getByText(message).element().closest(".acme-banner")?.querySelector("button");
      expect(dismiss("Saved")?.getAttribute("aria-label")).toBe("닫기");
      expect(dismiss("Nested")?.getAttribute("aria-label")).toBe("숨기기");
      expect(dismiss("Own")?.getAttribute("aria-label")).toBe("Own");
      expect(dismiss("Outside")?.getAttribute("aria-label")).toBe("Dismiss");
      await expect.element(page.getByRole("button", { name: "지우기" })).toBeInTheDocument();
      await page.getByRole("button", { name: /Day/ }).click();
      await expect.element(page.getByRole("button", { name: "이전 달" })).toBeVisible();
      await expect.element(page.getByRole("button", { name: "다음 달" })).toBeVisible();
    });
  });

  describe("Defaults", () => {
    test("a component takes what the closest Defaults gives, and its own props win", async () => {
      await mount("defaults");
      const classes = (name: string) =>
        page.getByRole("button", { name }).element().className.split(/\s+/);
      expect(classes("Save")).toEqual(
        expect.arrayContaining(["acme-button--primary", "acme-button--lg"]),
      );
      expect(classes("Skip")).toEqual(
        expect.arrayContaining(["acme-button--ghost", "acme-button--lg"]),
      );
      expect(classes("Nested")).toEqual(
        expect.arrayContaining(["acme-button--primary", "acme-button--sm"]),
      );
      expect(classes("Outside")).toEqual(
        expect.arrayContaining(["acme-button--secondary", "acme-button--md"]),
      );
      expect(classes("Retry")).not.toContain("acme-button--primary");
      expect(classes("Retry")).not.toContain("acme-button--lg");
      expect(page.getByText("Live").element().closest(".acme-badge")?.className).toMatch(
        /badge-success/,
      );
      // A large spinner is as tall as the large icon.
      const spinner = page.getByRole("status", { name: "Loading" }).element();
      expect(spinner.closest(".acme-spinner")?.getBoundingClientRect().height).toBe(
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--acme-size-spinner-lg"),
        ),
      );
    });
  });

  describe("Root parts", () => {
    test("every component's root element has its root part and the class, id and data attributes the app gives it", async () => {
      await mount("parts");
      const rooted = (name: string) => {
        const elements = document.querySelectorAll(`.app-${name}`);
        expect(elements, `.app-${name}`).toHaveLength(1);
        expect(elements[0]?.classList.contains(`acme-${name}`), `.app-${name}`).toBe(true);
        // The id and the `data-*` attribute the app gives go on the same element.
        expect(elements[0]?.id, `.app-${name}`).toBe(`app-${name}`);
        expect(elements[0]?.getAttribute("data-testid"), `.app-${name}`).toBe(`app-${name}`);
        expect(document.querySelectorAll(`[data-testid="app-${name}"]`)).toHaveLength(1);
      };
      const opened = new Set(["menu", "popover", "tooltip", "dialog"]);
      for (const name of PART_NAMES) if (!opened.has(name)) rooted(name);
      // A toast's root is its surface, not the region across the bottom of the window that it
      // rises in, which is in the top layer as a popover.
      const toast = document.querySelector(".app-toast");
      expect(toast?.hasAttribute("popover")).toBe(false);
      expect(toast?.parentElement?.closest("[popover]")).not.toBeNull();
      await page.getByRole("button", { name: "Export" }).hover();
      await expect.element(page.getByRole("tooltip"), { timeout: 3000 }).toBeVisible();
      rooted("tooltip");
      const trigger = page.getByRole("button", { name: "Options" });
      // Held before the menu opens: an open menu is modal, and hides it from a role query.
      const button = trigger.element();
      await trigger.click();
      await expect.element(page.getByRole("menu")).toBeVisible();
      rooted("menu");
      // The app's `data-*` reach a menu's trigger, and the id the menu gives it stays, so that
      // what the menu's parts say about each other holds.
      expect(button.getAttribute("data-testid")).toBe("app-trigger");
      expect(button.id).not.toBe("app-trigger");
      expect(button.getAttribute("aria-controls")).toBe("app-menu");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Details" }).click();
      await expect.element(page.getByRole("dialog", { name: "Popover" })).toBeVisible();
      rooted("popover");
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
      await page.getByRole("button", { name: "Open the dialog" }).click();
      await expect.element(page.getByRole("dialog")).toBeVisible();
      rooted("dialog");
    });
  });

  describe("Uncontrolled", () => {
    test("a control given no value keeps its own, from its default, and reports each change", async () => {
      await mount("uncontrolled");
      const changed = async (text: string) => {
        await expect.element(page.getByText(text)).toBeVisible();
      };
      const title = page.getByRole("textbox", { name: "Title" });
      await expect.element(title).toHaveValue(KEPT);
      await title.click();
      await userEvent.keyboard(" v2");
      await expect.element(title).toHaveValue(`${KEPT} v2`);
      await changed(`Title: ${KEPT} v2`);
      await expect.element(page.getByRole("searchbox", { name: "Find" })).toHaveValue("maps");

      const subscribe = page.getByRole("checkbox", { name: "Subscribe" });
      await expect.element(subscribe).toBeChecked();
      await page.getByText("Subscribe").click();
      await expect.element(subscribe).not.toBeChecked();
      await changed("Subscribe: false");
      const dark = page.getByRole("switch", { name: "Dark mode" });
      await expect.element(dark).not.toBeChecked();
      await page.getByText("Dark mode").click();
      await expect.element(dark).toBeChecked();

      await expect.element(page.getByRole("radio", { name: "Express" })).toBeChecked();
      await page.getByText("Standard", { exact: true }).click();
      await expect.element(page.getByRole("radio", { name: "Standard" })).toBeChecked();
      await changed("Delivery: standard");
      await expect.element(page.getByRole("radio", { name: "Medium" }).first()).toBeChecked();
      await page.getByText("Large").first().click();
      await expect.element(page.getByRole("radio", { name: "Large" }).first()).toBeChecked();

      const activity = page.getByRole("tab", { name: "Activity" });
      await expect.element(activity).toHaveAttribute("aria-selected", "true");
      await page.getByRole("tab", { name: "Members" }).click();
      await expect
        .element(page.getByRole("tab", { name: "Members" }))
        .toHaveAttribute("aria-selected", "true");

      const plan = selectField("Plan");
      await expect.element(plan).toHaveTextContent("Team");
      await plan.click();
      await page.getByRole("option", { name: "Business", exact: true }).click();
      await expect.element(plan).toHaveTextContent("Business");
      await changed("Plan: business");

      const volume = page.getByRole("slider", { name: "Volume" });
      expect(sliderValue(volume)).toBe("30");
      volume.element().focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(() => sliderValue(volume)).toBe("31");
    });

    test("a control given a value of undefined is controlled, and shows nothing chosen", async () => {
      await mount("uncontrolled");
      const fit = page.getByRole("radiogroup", { name: "Fit" });
      await fit.getByText("Small").click();
      await expect.element(fit.getByRole("radio", { name: "Small" })).not.toBeChecked();
    });

    test("a form's reset puts a control that keeps its own back to its default", async () => {
      await mount("uncontrolled");
      const title = page.getByRole("textbox", { name: "Title" });
      await title.click();
      await userEvent.keyboard(" v2");
      const subscribe = page.getByRole("checkbox", { name: "Subscribe" });
      await page.getByText("Subscribe").click();
      await expect.element(subscribe).not.toBeChecked();
      await page.getByRole("button", { name: "Reset" }).click();
      await expect.element(title).toHaveValue(KEPT);
      await expect.element(subscribe).toBeChecked();
      // What the control keeps follows the reset: the next change starts from the default.
      await title.click();
      await userEvent.keyboard("{End}!");
      await expect.element(title).toHaveValue(`${KEPT}!`);
    });
  });

  describe("Focus and read-only", () => {
    test("a field, a button and a checkbox report when they take and lose the focus", async () => {
      await mount("focus");
      await userEvent.tab();
      await expect.element(page.getByRole("textbox", { name: "Name" })).toHaveFocus();
      await userEvent.tab();
      await userEvent.tab();
      await expect.element(page.getByRole("button", { name: "Continue" })).toHaveFocus();
      await userEvent.tab();
      await expect
        .element(page.getByText("name focus, name blur, button focus, button blur, checkbox focus"))
        .toBeVisible();
    });

    test("a read-only field takes the focus and keeps its text", async () => {
      await mount("focus");
      const reference = page.getByRole("textbox", { name: "Reference" });
      await expect.element(reference).toHaveAttribute("readonly");
      await reference.click();
      await expect.element(reference).toHaveFocus();
      await userEvent.keyboard("123");
      await expect.element(reference).toHaveValue("XDS-7");
    });
  });

  describe("Toast", () => {
    test("it is announced, and its action runs and closes it", async () => {
      await mount("toast");
      await page.getByRole("button", { name: "Delete a draft" }).click();
      await expect.element(page.getByRole("status")).toMatchTextContent(TOAST.message);
      await expect.element(page.getByText("The draft is deleted.")).toBeVisible();
      await page.getByRole("button", { name: "Undo" }).click();
      await expect.element(page.getByText(TOAST.message)).not.toBeInTheDocument();
      await expect.element(page.getByText("The draft is there.")).toBeVisible();
    });

    test("it leaves on its own, but not while the pointer rests on it", async () => {
      await mount("toast");
      await page.getByRole("button", { name: "Delete a draft" }).click();
      const message = page.getByText(TOAST.message);
      await message.hover();
      await wait(TOAST.duration * 1.5);
      await expect.element(message).toBeVisible();
      await userEvent.unhover(message);
      await expect.element(message, { timeout: TOAST.duration * 3 }).not.toBeInTheDocument();
    });
  });

  describe("ToastQueue", () => {
    test("it shows the toasts one at a time, in order, each announced on its own", async () => {
      await mount("toast-queue");
      await page.getByRole("button", { name: "Archive two" }).click();
      const status = page.getByRole("status");
      await expect.element(status).toMatchTextContent(QUEUED[0]);
      expect(status.element().textContent).not.toContain(QUEUED[1]);
      await expect.element(page.getByText("Left: 2")).toBeVisible();
      await expect.element(status, { timeout: TOAST.duration * 3 }).toMatchTextContent(QUEUED[1]);
      expect(status.element().textContent).not.toContain(QUEUED[0]);
      await expect
        .element(page.getByText("Left: 0"), { timeout: TOAST.duration * 3 })
        .toBeVisible();
      await expect.element(page.getByText(QUEUED[1])).not.toBeInTheDocument();
    });

    test("one raised again while the same waits takes its place", async () => {
      await mount("toast-queue");
      await page.getByRole("button", { name: "Archive two" }).click();
      await page.getByRole("button", { name: "Archive the monthly again" }).click();
      await expect.element(page.getByText("Left: 2")).toBeVisible();
    });
  });
}
