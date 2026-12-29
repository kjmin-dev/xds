import type { IconGlyph } from "@acme/tokens";
import { submenuId, submenuRowId } from "./submenu.ts";

export type MenuItem =
  | "separator"
  | {
      label: string;
      icon?: IconGlyph;
      shortcut?: string;
      onSelect: () => void;
      /** An action that destroys something. Drawn in the danger color. */
      danger?: boolean;
      disabled?: boolean;
      /** The current choice among its neighbours. Marked with a check at the end of the row. */
      selected?: boolean;
      items?: undefined;
    }
  | {
      label: string;
      icon?: IconGlyph;
      /**
       * More items, which open in a menu of their own beside the row. It has these in place of an
       * `onSelect`, and any of them may have `items` again.
       */
      items: readonly MenuItem[];
      disabled?: boolean;
      onSelect?: undefined;
      shortcut?: undefined;
      danger?: undefined;
      selected?: undefined;
    };

/** Menu's props in every framework, short of its trigger. */
export type MenuBaseProps = {
  /** Names the menu for assistive technology. */
  label: string;
  items: readonly MenuItem[];
  /**
   * What opens the menu: a press on the trigger, or a request for a context menu on it (a
   * secondary click, a long press, Shift+F10 or the Menu key), which then is a region, not a
   * control.
   */
  triggerMode?: "press" | "context";
  /** The edge of the trigger the menu lines up with. */
  align?: "start" | "end";
};

/** The class of a row of the menu. The highlight and the disabled look come from attributes. */
export function menuItemClass(danger = false): string {
  return danger ? "acme-menu__item acme-menu__item--danger" : "acme-menu__item";
}

/**
 * The box to place a menu against: its trigger's box before the transform that scales the
 * trigger about its center while the menu is open, so the menu stays where it opened.
 */
export function layoutRect(element: HTMLElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/**
 * Whether a press on a menu's trigger opens the menu as the button goes down rather than on
 * the click: the main button of a mouse, without Control (which asks for the context menu on a
 * Mac), on an enabled trigger. The pressed trigger then takes the focus, so the focus that
 * comes back to it when the menu closes shows no keyboard ring. Touch and pen open it on the
 * click, as Zag does.
 */
export function opensOnPress(event: {
  pointerType: string;
  button: number;
  ctrlKey: boolean;
  currentTarget: EventTarget | null;
}): boolean {
  return (
    event.pointerType === "mouse" &&
    event.button === 0 &&
    !event.ctrlKey &&
    !(event.currentTarget instanceof Element && event.currentTarget.matches(":disabled"))
  );
}

/**
 * The value of the row at `index` of the menu `id`: its position, because two items may have the
 * same label, or the id of the row where it opens a submenu.
 */
export function menuItemValue(id: string, items: readonly MenuItem[], index: number): string {
  const item = items[index];
  return typeof item === "object" && item.items && !item.disabled
    ? submenuRowId(submenuId(id, index))
    : String(index);
}

/** Runs the item whose row has `value`. */
export function chooseMenuItem(items: readonly MenuItem[], value: string): void {
  const item = items[Number(value)];
  if (typeof item === "object") item.onSelect?.();
}

/**
 * The value of the first item of the menu `id` that can be used: where the highlight goes when a
 * screen reader or a script opens the menu with a click, as the keyboard puts it there, so the
 * next key works the list at once.
 */
export function firstMenuValue(id: string, items: readonly MenuItem[]): string | undefined {
  const first = items.findIndex((item) => item !== "separator" && !item.disabled);
  return first >= 0 ? menuItemValue(id, items, first) : undefined;
}

/**
 * For the `pointerdown` of a context region. A finger or a pen asks for the menu with a long
 * press, which must not select the text under it nor raise iOS's callout meanwhile; a mouse asks
 * with its secondary button, and selects the region's text as it does any other. The stylesheet
 * keeps the selection off while the attribute is there.
 */
export function contextRegionPress(event: {
  pointerType: string;
  currentTarget: EventTarget | null;
}) {
  if (event.currentTarget instanceof Element)
    event.currentTarget.toggleAttribute("data-touch", event.pointerType !== "mouse");
}

let nativeRequest: AbortController | undefined;

/**
 * Keeps the browser's own menu shut for the rest of a key press that has opened this one.
 * Chromium on Windows asks for its menu when the Menu key comes up, not when it goes down, and
 * asks whatever has the focus by then, which is the open menu, outside the region; it does not
 * ask when the key's release is handled. Until the key is up, a request that still comes is
 * dropped. A press of a pointer, or the window losing the focus with the key down, ends it, so
 * that a secondary click is never taken for the key's.
 */
function dropNativeRequest(key: string) {
  nativeRequest?.abort();
  const controller = new AbortController();
  nativeRequest = controller;
  const options = { capture: true, signal: controller.signal };
  document.addEventListener(
    "contextmenu",
    (event) => {
      event.preventDefault();
      event.stopPropagation();
    },
    options,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (event.key !== key) return;
      event.preventDefault();
      // The browser asks once the release has been handled, in the same task.
      setTimeout(() => controller.abort());
    },
    options,
  );
  document.addEventListener("pointerdown", () => controller.abort(), options);
  // Not in the capture phase, where the window would hear every element's blur as well.
  window.addEventListener("blur", () => controller.abort(), { signal: controller.signal });
}

/**
 * For the `keydown` of a context region: Shift+F10 and the Menu key open the menu under the
 * region, at the edge `align` lines it up with, wherever the pointer is, and in the browsers
 * that have no such key of their own.
 */
export function contextMenuKey(
  event: {
    key: string;
    shiftKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
    metaKey: boolean;
    currentTarget: EventTarget | null;
    preventDefault(): void;
  },
  align: "start" | "end" = "start",
) {
  if (
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    !(event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))
  )
    return;
  const region = event.currentTarget;
  if (!(region instanceof HTMLElement)) return;
  event.preventDefault();
  const rect = region.getBoundingClientRect();
  // The menu hangs from a point with its own start or end edge on it, and that edge is its right
  // one where text runs from right to left. The menu takes the direction of its region.
  const rtl = getComputedStyle(region).direction === "rtl";
  region.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: (align === "start") === rtl ? rect.right : rect.left,
      clientY: rect.bottom,
    }),
  );
  // After this one's own request, which is not the browser's.
  dropNativeRequest(event.key);
}
