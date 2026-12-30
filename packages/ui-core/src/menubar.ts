import { moveRovingFocus } from "./focus.ts";
import { opensOnPress } from "./menu.ts";
import { isOwnKey } from "./page-keys.ts";
import { submenuId, submenuRowId } from "./submenu.ts";

export type MenubarItem = {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  separator?: boolean;
  /**
   * More items, which open in a menu of their own beside the row, and may have `items` again. The
   * bar's `onSelect` gets the id of the one chosen in them, never that of this item.
   */
  items?: readonly MenubarItem[];
} & ({ items?: undefined } | { shortcut?: undefined; danger?: undefined; separator?: undefined });

export type MenubarMenu = {
  id: string;
  label: string;
  items: readonly MenubarItem[];
};

export type MenubarBaseProps = {
  label: string;
  menus: readonly MenubarMenu[];
};

export const MENUBAR_PARTS = {
  root: "acme-menubar",
  trigger: "acme-menubar__trigger",
  positioner: "acme-menubar__positioner",
  popup: "acme-menubar__popup",
  list: "acme-menubar__list",
  item: "acme-menubar__item",
  itemLabel: "acme-menubar__item-label",
  shortcut: "acme-menubar__shortcut",
  chevron: "acme-menubar__chevron",
  separator: "acme-menubar__separator",
} as const;

// One menu machine draws every menu of the bar: its trigger is whichever name was opened last,
// Zag's `triggerValue`, and its list holds that menu's items. So moving to the next menu moves
// one open list instead of closing one and opening another, and the focus never leaves it.

/** What the functions below use of the machine's api. */
type MenubarApi = {
  open: boolean;
  triggerValue: string | null;
  highlightedValue: string | null;
  setOpen(open: boolean): void;
  setTriggerValue(value: string | null): void;
  setHighlightedValue(value: string): void;
};

/** The class of an item. The highlight and the disabled look come from attributes. */
export function menubarItemClass(danger = false): string {
  return danger ? `${MENUBAR_PARTS.item} ${MENUBAR_PARTS.item}--danger` : MENUBAR_PARTS.item;
}

/** The menu whose list is open, or is animating out. */
export function openMenubarMenu(
  menus: readonly MenubarMenu[],
  triggerValue: string | null,
): MenubarMenu | undefined {
  return menus.find((menu) => menu.id === triggerValue);
}

/** The name the Tab key stops at: the one focused last, while the bar still has it. */
export function menubarTabStop(
  menus: readonly MenubarMenu[],
  focused: string | undefined,
): string | undefined {
  return (menus.find((menu) => menu.id === focused) ?? menus[0])?.id;
}

/** The id of the menu `menu` of the bar `id`, for the rows and the submenus in it. */
export function menubarMenuId(id: string, menu: MenubarMenu): string {
  return `${id}:${menu.id}`;
}

/**
 * The value of an item in the open list of `menu`: its id, which is what the bar reports, or the id
 * of the row where it opens a submenu.
 */
export function menubarItemValue(menu: string, item: MenubarItem): string {
  return item.items && !item.disabled ? submenuRowId(submenuId(menu, item.id)) : item.id;
}

/**
 * The id of the row with the highlight, where it opens a submenu, for the list's
 * `aria-activedescendant`. The machine knows such a row by its submenu, which joins it only once
 * the row is on the page: the highlight that opens the next menu of the bar is there before.
 */
export function highlightedSubmenuRow(
  id: string,
  menu: MenubarMenu | undefined,
  highlighted: string | null,
): string | undefined {
  if (!menu || highlighted === null) return undefined;
  const of = menubarMenuId(id, menu);
  return menu.items.some((item) => item.items && menubarItemValue(of, item) === highlighted)
    ? highlighted
    : undefined;
}

/** Opens `menu`, with the highlight on its first item where the keys opened it. */
function show(api: MenubarApi, menu: MenubarMenu, highlightIn?: string) {
  api.setTriggerValue(menu.id);
  if (!api.open) api.setOpen(true);
  // The highlight of the menu before is an item this one does not have.
  const first = menu.items.find((item) => !item.separator && !item.disabled);
  api.setHighlightedValue(highlightIn && first ? menubarItemValue(highlightIn, first) : "");
}

/**
 * For the `pointerdown` of a name: a mouse opens its menu as the button goes down, as a native
 * menu bar does. Touch and pen open it on the click. Returns whether it opened the menu, for
 * `clickMenubarName`.
 */
export function pressMenubarName(
  event: Parameters<typeof opensOnPress>[0],
  api: MenubarApi,
  menu: MenubarMenu,
): boolean {
  if (!opensOnPress(event) || (api.open && api.triggerValue === menu.id)) return false;
  show(api, menu);
  return true;
}

/**
 * For the `click` of a name, before the machine's own handler, which leaves a click that was
 * already handled. The click of a press that opened the menu does nothing more, and one on the
 * name of the open menu closes it: the machine takes a trigger with the role of a menu item for
 * a submenu's, whose click closes nothing. Any other click is the machine's.
 */
export function clickMenubarName(
  event: { detail: number; preventDefault(): void },
  api: MenubarApi,
  menu: MenubarMenu,
  pressOpened: boolean,
): void {
  // A click with no pointer behind it, from a screen reader, ends no press.
  if (pressOpened && event.detail !== 0) {
    event.preventDefault();
  } else if (api.open && api.triggerValue === menu.id) {
    event.preventDefault();
    api.setOpen(false);
  }
}

/** For the `pointerenter` of a name: while a menu is open, the pointer opens the one it is over. */
export function enterMenubarName(
  event: { pointerType: string },
  api: MenubarApi,
  menu: MenubarMenu,
): void {
  if (event.pointerType === "mouse" && api.open && api.triggerValue !== menu.id) show(api, menu);
}

type Keydown = Parameters<typeof moveRovingFocus>[3] & {
  currentTarget: EventTarget | null;
  preventDefault(): void;
};

/** For the `keydown` of a name: Left, Right, Home and End move across the names. */
export function moveMenubarName(event: Keydown): void {
  const name = event.currentTarget;
  if (!(name instanceof HTMLElement)) return;
  if (moveRovingFocus(name.parentElement, `.${MENUBAR_PARTS.trigger}`, name, event))
    event.preventDefault();
}

/**
 * For the `keydown` of the open list of the bar `id`, and with `submenu` of a submenu in it, before
 * the machine's own handler, which leaves a key that was already handled: Left and Right open the
 * neighboring menu on its first item. Not where the machine has something for the key: the one that
 * points on opens the submenu of the row with the highlight, and the one that points back closes a
 * submenu.
 */
export function moveMenubarMenu(
  event: Keydown & { target: EventTarget | null },
  api: MenubarApi,
  menus: readonly MenubarMenu[],
  id: string,
  submenu = false,
): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const list = event.currentTarget;
  if (!(list instanceof HTMLElement) || !isOwnKey(event) || menus.length === 0) return;
  const rtl = getComputedStyle(list).direction === "rtl";
  const step = (event.key === "ArrowRight") === rtl ? -1 : 1;
  if (step === -1 && submenu) return;
  if (step === 1 && list.querySelector("[data-highlighted][aria-haspopup]")) return;
  event.preventDefault();
  const index = menus.findIndex((menu) => menu.id === api.triggerValue);
  const next = menus[(index + step + menus.length) % menus.length];
  if (next) show(api, next, menubarMenuId(id, next));
}
