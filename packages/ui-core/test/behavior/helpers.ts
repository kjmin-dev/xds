// What the checks of more than one component use.

import { vi } from "vitest";
import { type Locator, page } from "vitest/browser";

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether focus is on the element or inside it. */
export const holdsFocus = (locator: Locator) => locator.element().contains(document.activeElement);

// The ARIA Authoring Practices give a menu or a list box two ways to move the keyboard's focus
// through its items: DOM focus moves to the item, or stays on the menu or the list and its
// aria-activedescendant names the item, as with Zag.js. Assistive technology reports either as
// focus on the item.
export const isFocused = (locator: Locator) => {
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
export const hiddenFromAssistiveTechnology = (element: Element) =>
  element.closest('[inert], [aria-hidden="true"]') !== null;

// The field of a select is a button that opens a list box, named by the chosen option and the
// label, as in these libraries, or a combobox named by the label, as in the ARIA pattern for a
// select-only combobox. Either name holds the label.
export const selectField = (label: string) =>
  page
    .getByRole("button", { name: label, exact: false })
    .or(page.getByRole("combobox", { name: label, exact: false }));

// A native range input reports its value as its value, an element with the slider role as
// aria-valuenow. Either is what assistive technology reads out.
export const sliderValue = (locator: Locator) => {
  const element = locator.element();
  return element instanceof HTMLInputElement
    ? element.value
    : element.getAttribute("aria-valuenow");
};

// The field of a date picker is a button named by the chosen day and the label, as a Select's
// field is.
export const dateField = (label: string) => page.getByRole("button", { name: label, exact: false });

/** The name of the day of the open calendar that has the focus, or null. */
export const focusedDay = () => {
  const element = document.activeElement;
  return element?.closest('[role="grid"]') ? element.getAttribute("aria-label") : null;
};

/**
 * Runs `check` with the page's clock on `now` (local time), which `setNow` moves, so that what a
 * check expects of today does not depend on the day it runs. Only the date is faked: timers run
 * as they do.
 */
export async function onDay(now: Date, check: (setNow: (now: Date) => void) => Promise<void>) {
  vi.useFakeTimers({ now, toFake: ["Date"], shouldAdvanceTime: true });
  try {
    await check((next) => vi.setSystemTime(next));
  } finally {
    vi.useRealTimers();
  }
}
