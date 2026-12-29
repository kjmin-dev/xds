import * as dialog from "@zag-js/dialog";
import { getInteractionModality, returnFocusTo } from "@zag-js/dom-query/focus-visible";

/**
 * Zag's dialog machine for the overlays that an app's state opens, with no trigger of Zag's:
 * Dialog, AlertDialog, Drawer, CommandPalette, Lightbox and Tour.
 *
 * Zag knows which popup another belongs to by the trigger that opened it. With none, an
 * AlertDialog over a Dialog would be outside it, and the focus that goes there would close the
 * Dialog. So one of these belongs to the popup that is on top as it opens.
 */
export const dialogMachine: dialog.Machine = /* @__PURE__ */ belongingToTop(dialog.machine);

function belongingToTop(machine: dialog.Machine): dialog.Machine {
  const effects = machine.implementations?.effects;
  return {
    ...machine,
    implementations: {
      ...machine.implementations,
      effects: {
        ...effects,
        trackPopup(params) {
          const { prop, scope } = params;
          const parentId = prop("parentId") ?? popupOnTop(scope.getDoc(), scope.id);
          const withParent = ((key) => (key === "parentId" ? parentId : prop(key))) as typeof prop;
          return effects?.trackPopup?.({
            ...params,
            prop: withParent,
            watchEffect: (deps, setup) =>
              params.watchEffect(deps, () => {
                const stop = setup();
                return (reason) => {
                  stop?.(reason);
                  if (reason !== "restart") returnFromUnder(prop("finalFocusEl"));
                };
              }),
          });
        },
      },
    },
  };
}

/**
 * A dialog gives the focus back in the next frame, and leaves it where it is if it has gone on
 * from the dialog. Closed within a frame of its opening, before the dialog under it is out of
 * reach, it finds the focus on that one, which took it as the top one again, and the control
 * inside that opened it would get none.
 */
function returnFromUnder(target: dialog.Props["finalFocusEl"]): void {
  const opener = typeof target === "function" ? target() : undefined;
  if (!opener) return;
  // After Zag's own, which it asked for first.
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (!active?.matches("[data-dialog-content]") || !active.contains(opener)) return;
    returnFocusTo(opener, {
      preventScroll: true,
      focusVisible: getInteractionModality() === "keyboard",
    });
  });
}

// The popups that can hold what opens a dialog, and stay open under it.
const HOLDERS =
  '[data-dialog-content][data-state="open"], [data-popover-content][data-state="open"]';

/** The id of the machine of the open popup on top, beside the dialog `id` itself. */
function popupOnTop(doc: Document, id: string | undefined): string | undefined {
  const own = doc.querySelector(`[data-dialog-content="${CSS.escape(id ?? "")}"]`);
  let top: { id: string; level: number } | undefined;
  for (const popup of doc.querySelectorAll<HTMLElement>(HOLDERS)) {
    if (popup === own) continue;
    const layer = getComputedStyle(popup).getPropertyValue("--layer-index");
    // One that opens in the same moment has no layer yet: the one drawn first is under the other.
    if (
      layer === "" &&
      own &&
      !(own.compareDocumentPosition(popup) & Node.DOCUMENT_POSITION_PRECEDING)
    )
      continue;
    const level = layer === "" ? Number.POSITIVE_INFINITY : Number(layer);
    const owner = popup.dataset.dialogContent ?? popup.dataset.popoverContent;
    if (owner && (!top || level >= top.level)) top = { id: owner, level };
  }
  return top?.id;
}
