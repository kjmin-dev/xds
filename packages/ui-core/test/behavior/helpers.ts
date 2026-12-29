// What the checks of more than one component use.

import { vi } from "vitest";
import { cdp, type Locator, page, userEvent } from "vitest/browser";

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Safari on a Mac, which has keys of its own for moving the focus and the caret. */
export const MAC_WEBKIT =
  typeof navigator !== "undefined" &&
  /Mac/i.test(navigator.platform) &&
  /AppleWebKit/.test(navigator.userAgent) &&
  !/Chrome|Chromium/.test(navigator.userAgent);

/**
 * Moves keyboard focus to the next (or previous) interactive control. macOS WebKit skips buttons,
 * links, checkboxes and radios on plain Tab unless Full Keyboard Access is on and uses Option+Tab
 * (`Alt+Tab`) instead, whereas Chromium and Linux WebKitGTK reach every control with plain Tab.
 */
export function tab(options?: { shift?: boolean }): Promise<void> {
  if (!MAC_WEBKIT) return userEvent.tab(options);
  return userEvent.keyboard(
    options?.shift ? "{Alt>}{Shift>}{Tab}{/Shift}{/Alt}" : "{Alt>}{Tab}{/Alt}",
  );
}

/**
 * Presses a key that an input method takes, as Chrome and as Safari send it: the first says that a
 * composition is open, and the second marks the key alone. Returns whether the field left both to
 * the input method.
 */
export function pressInComposition(element: Element, key: string): boolean {
  return [{ isComposing: true }, { keyCode: 229 }].every((mark) =>
    element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...mark }),
    ),
  );
}

/** Whether the browser takes the commands of an input method (`inputMethod`): Chrome alone does. */
export const HAS_INPUT_METHOD =
  typeof navigator !== "undefined" && /Chrome/.test(navigator.userAgent);

/** What an input method does in the focused field, by the browser's own commands for one. */
export const inputMethod = {
  /** Shows `text` as what is being composed, in place of what was. */
  compose: (text: string) =>
    send("Input.imeSetComposition", {
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
    }),
  /** Ends the composition with `text`, or types it where none is open. */
  commit: (text: string) => send("Input.insertText", { text }),
  /** The key the person pressed, as the page is told of it: the input method has it. */
  key: (key: string) =>
    send("Input.dispatchKeyEvent", { type: "rawKeyDown", windowsVirtualKeyCode: 229, key }),
};

// The session's type comes with the provider of the browser, which this package does not name.
const send = (method: string, params: object) =>
  (cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(
    method,
    params,
  );

/** Whether a press in the middle of the element reaches it, with nothing drawn over it. */
export const takesPress = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
};

/**
 * Clicks a button of the page behind a modal, as the app would act by itself while it is open: the
 * modal covers the page, and hides it from the queries by role too.
 */
export const fromTheApp = (name: string) =>
  (
    page.getByRole("button", { name, exact: true, includeHidden: true }).element() as HTMLElement
  ).click();

/**
 * Lets no animation frame come before what it returns is called, which runs those that were asked
 * for: a key may be pressed before the next one does.
 */
export function holdFrames(): () => void {
  const ask = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);
  const held = new Map<number, FrameRequestCallback>();
  let last = 0;
  window.requestAnimationFrame = (callback) => {
    held.set(--last, callback);
    return last;
  };
  window.cancelAnimationFrame = (id) => {
    if (!held.delete(id)) cancel(id);
  };
  return () => {
    window.requestAnimationFrame = ask;
    window.cancelAnimationFrame = cancel;
    // At once, so that what asked for them can still take them back.
    for (const callback of held.values()) callback(performance.now());
  };
}

/**
 * Moves a mouse from one element to another at `point`, as the browser tells the page of it. By
 * events of our own, so that the time between two moves is the page's own, however busy the
 * machine is.
 */
export function movePointer(from: Element, to: Element, point: { x: number; y: number }): void {
  const send = (element: Element, type: string, relatedTarget: Element | null) =>
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: !/enter|leave/.test(type),
        cancelable: true,
        pointerType: "mouse",
        clientX: point.x,
        clientY: point.y,
        relatedTarget,
      }),
    );
  // Those a move enters and leaves are told from the outside in and from the inside out.
  const around = (element: Element) => {
    const path: Element[] = [];
    for (let at: Element | null = element; at; at = at.parentElement) path.push(at);
    return path;
  };
  if (from !== to) {
    send(from, "pointerout", to);
    for (const left of around(from)) if (!left.contains(to)) send(left, "pointerleave", to);
    send(to, "pointerover", from);
    for (const entered of around(to).toReversed())
      if (!entered.contains(from)) send(entered, "pointerenter", from);
  }
  send(to, "pointermove", null);
}

/** Presses the corner of the page, which a modal in the middle or at the end edge does not cover. */
export const pressOutside = () =>
  userEvent.click(document.documentElement, { position: { x: 4, y: 4 } });

/**
 * Presses a button as in Safari, which gives it no focus: the focus stays on the closest element
 * around it that takes one, such as the dialog it is in. Every browser of these tests does so for a
 * press whose `mousedown` is prevented.
 */
export async function pressAsInSafari(button: Locator): Promise<void> {
  const element = button.element();
  element.addEventListener("mousedown", (event) => event.preventDefault(), { once: true });
  await button.click();
}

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

/** How long to wait for a list to take the next key as a new search, or as no part of one. */
export const SEARCH_OVER = 600;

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

/**
 * What a modal list changes on the page behind it while `act` runs, by a description of each
 * change: the attributes of the document, its body and the body's other children, where it
 * locks the page's scrolling and hides the page from assistive technology. Moving through an
 * open list changes none of them; it is locked and hidden once, as the list opens.
 */
export async function changesBehind(inside: Element, act: () => Promise<void>) {
  // The portal's element at the end of the body, which holds the overlay and where it is placed.
  const layer = inside.closest("body > *") ?? inside;
  const changes: string[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      const target = record.target;
      if (!(target instanceof Element) || target === layer) continue;
      const page =
        target === document.documentElement ||
        target === document.body ||
        target.parentElement === document.body;
      // Zag announces the highlighted option in a live region of its own.
      if (!page || target.hasAttribute("data-live-announcer")) continue;
      const html = target.outerHTML.slice(0, 80);
      changes.push(`${record.attributeName ?? ""} on ${html}`);
    }
  });
  observer.observe(document, { subtree: true, attributes: true });
  await act();
  // The changes of a frame later, such as a modal hiding the page again.
  await wait(100);
  observer.disconnect();
  return changes;
}
