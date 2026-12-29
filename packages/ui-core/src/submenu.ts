// The menus that open beside a row of a Menu or a Menubar, each a Zag menu machine of its own that
// is told of the one above it. Both components draw them, and what they share is here.

import { border, space } from "@acme/tokens";
import * as menu from "@zag-js/menu";
import { directionAround, pageDirection, type WritingDirection } from "./direction.ts";
import { readCssPx } from "./theme-scope.ts";

/** How long the pointer may rest on its way from the row to the submenu before that closes. */
const REST_MS = 300;

/**
 * Zag's menu machine, for a submenu. As the pointer crosses the other rows on its way from its
 * row to a submenu, Zag keeps that open, but only for the tenth of a second after it left the row,
 * which most hands take longer than. Here it stays for as long as the pointer moves on.
 */
export const submenuMachine: menu.Machine = /* @__PURE__ */ patientMenu(menu.machine);

function patientMenu(machine: menu.Machine): menu.Machine {
  return {
    ...machine,
    implementations: {
      ...machine.implementations,
      effects: {
        ...machine.implementations?.effects,
        waitForCloseDelay({ scope, send }) {
          const page = scope.getDoc();
          let timer: ReturnType<typeof setTimeout>;
          const wait = () => {
            clearTimeout(timer);
            timer = setTimeout(() => send({ type: "DELAY.CLOSE", src: "trigger-hover" }), REST_MS);
          };
          wait();
          page.addEventListener("pointermove", wait);
          return () => {
            clearTimeout(timer);
            page.removeEventListener("pointermove", wait);
          };
        },
      },
    },
  };
}

/** The id of the submenu that the row `row` of the menu `menu` opens. */
export function submenuId(menu: string, row: string | number): string {
  return `${menu}:${row}:submenu`;
}

/** The id of the row that opens `submenu`, by which the menu it is in knows it: its value there. */
export function submenuRowId(submenu: string): string {
  return `${submenu}:row`;
}

/**
 * What a row says of a submenu that it cannot open, being disabled: it has no machine then. In
 * words, since Solid leaves out an attribute that is `false`.
 */
export const CLOSED_SUBMENU = { "aria-haspopup": "menu", "aria-expanded": "false" } as const;

/**
 * The direction text runs in around what opens the menu `id`, for Zag, which cannot read it: its
 * submenus open to the end side, by the key that points there. Asked as the menu opens, since a
 * Menu has no element of its own on the page before.
 */
export function menuDirection(id: string): WritingDirection {
  const opener =
    document.getElementById(`${id}:trigger`) ?? document.getElementById(`${id}:context`);
  return opener ? directionAround(opener) : pageDirection();
}

/** The props of a submenu's machine, beside what is done with a choice. `parent` is the menu of its row. */
export function submenuProps(submenu: { id: string; label: string; parent: menu.Service }) {
  const { id, label, parent } = submenu;
  return {
    id,
    ids: { trigger: submenuRowId(id) },
    dir: parent.prop("dir"),
    "aria-label": label,
    positioning: {
      // Up by the surface's border and the list's padding, which puts the first item at the height
      // of the row.
      shift: -(
        readCssPx(null, "--acme-space-1", space[1]) +
        readCssPx(null, "--acme-border-width-thin", border.width.thin)
      ),
      // On a narrow screen neither side has room for it, and it covers its row's menu instead.
      overlap: true,
    },
    dismissable: (attempt) => {
      // Zag would close every menu. This one alone closes, as with the arrow key that points back,
      // which gives the highlight and the focus back to its row.
      if (attempt.reason === "escape-key") {
        attempt.event?.preventDefault();
        parent.refs.get("children")[id]?.send({ type: "ARROW_LEFT", src: "escape-key" });
        return false;
      }
      // And it takes its own row for outside: a press there would close the menu that the press of
      // a moment before, or the pointer resting on it, has opened.
      const { target } = attempt;
      const row = document.getElementById(submenuRowId(id));
      return !(target instanceof Node && row?.contains(target));
    },
    onOpenChange: ({ open, reason }: menu.OpenChangeDetails) => {
      // Android's Back closes the submenu alone, and Zag leaves the focus in it.
      if (!open && reason === "close-watcher") parent.send({ type: "FOCUS_MENU" });
    },
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  } satisfies menu.Props;
}

/**
 * For the `click` of the row that opens `submenu`, before Zag's own handler. One with no pointer
 * behind it comes from a screen reader or a script, and opens the submenu on its first item, as the
 * keys do.
 */
export function clickSubmenuRow(
  event: { detail: number; preventDefault(): void },
  submenu: menu.Service,
): void {
  if (event.detail !== 0) return;
  event.preventDefault();
  submenu.send({ type: "OPEN_AUTOFOCUS", src: "trigger-click" });
}
