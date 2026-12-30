import { space } from "@acme/tokens";
import { check } from "@acme/tokens/icons";
import {
  classes,
  contextMenuKey,
  contextRegionPress,
  firstMenuValue,
  keepListKeys,
  layoutRect,
  leaveEscapeToFields,
  type MenuBaseProps,
  menuItemClass,
  opensOnPress,
  readCssPx,
  underlayLayerStyle,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, type Element, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { modalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { provideTrigger, TriggerContext, type TriggerProps } from "./trigger.ts";

export type { MenuItem } from "@acme/ui-core";

export type MenuProps = MenuBaseProps &
  RootProps & {
    /** The control that opens the menu: a Button or an IconButton. */
    trigger: Element;
  };

/**
 * A list of actions that opens from a control. Choosing an item calls its `onSelect` and
 * closes the menu; a press outside or Escape closes it too, and focus goes back to the
 * trigger.
 *
 * The trigger reports that it opens a menu and whether the menu is open. The arrow keys move
 * the highlight and Enter chooses.
 *
 * Its `class` and `style` are the menu's surface's, which is in the page only while it is open.
 */
export function Menu(props: MenuProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const service = useMachine(menu.machine, () => ({
    id,
    // The app's id goes on the surface, where Zag looks for it by this one.
    ids: { content: props.id, contextTrigger: `${id}:context` },
    finalFocusEl: () =>
      props.triggerMode === "context" ? document.getElementById(`${id}:context`) : null,
    "aria-label": props.label,
    positioning: {
      placement: `bottom-${props.align ?? "start"}` as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      getAnchorRect: (anchor) => (anchor instanceof HTMLElement ? layoutRect(anchor) : null),
    },
    onSelect: (details: menu.SelectionDetails) => {
      // The values are positions, because two items may have the same label.
      const item = props.items[Number(details.value)];
      if (item && item !== "separator") item.onSelect();
    },
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  }));
  const api = createMemo(() => menu.connect(service, normalizeProps));
  // Whether the last press on the trigger opened the menu, which its click must then not do.
  let pressOpened = false;
  const trigger = provideTrigger(() => {
    return mergeProps(api().getTriggerProps() as TriggerProps, {
      // Added to the control's own class; the trigger looks pressed while its menu is open.
      class: "acme-menu__trigger",
      // A mouse opens the menu as its button goes down; touch and pen open it on the click,
      // as Zag does.
      onPointerDown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
        pressOpened = opensOnPress(event) && !api().open;
        if (pressOpened) api().setOpen(true);
      },
      onClick: (event: MouseEvent) => {
        // A click with no pointer behind it comes from a screen reader or a script.
        const pointer = event.detail !== 0;
        // The press opened the menu already. This handler runs before Zag's, which skips a
        // handled click. Not told by the click's pointer type: a browser may send the click
        // as a plain mouse event.
        if (pressOpened && pointer) {
          pressOpened = false;
          event.preventDefault();
          return;
        }
        if (pointer) return;
        // After the machine has opened the menu.
        requestAnimationFrame(() => {
          if (!api().open) return;
          const first = firstMenuValue(props.items);
          if (first !== undefined) api().setHighlightedValue(first);
        });
      },
    });
  }, mergeProps);
  const region = createMemo(() => {
    // Zag's style for the region is left out: it keeps a mouse from selecting the region's text,
    // for the sake of a long press, which the stylesheet sees to for a finger alone.
    const { style: _style, ...rest } = api().getContextTriggerProps();
    return mergeProps(rest, {
      class: "acme-menu__region",
      onPointerDown: contextRegionPress,
      onKeyDown: (event: KeyboardEvent) => contextMenuKey(event, props.align),
    });
  });
  let positioner: HTMLDivElement | undefined;
  let surface: HTMLDivElement | undefined;
  let list: HTMLDivElement | undefined;
  modalPopover(
    () => api().open,
    () => positioner,
  );
  const present = createPresence(
    () => api().open,
    () => [surface],
  );
  const content = mergeProps(() => api().getContentProps(), rootAttributes(props), {
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent) =>
      keepListKeys(event, list, ".acme-menu__item:not([data-disabled])", (value) =>
        api().setHighlightedValue(value),
      ),
    // The app's, laid over Zag's.
    get style() {
      return props.style;
    },
  });
  return (
    <>
      <Show
        when={props.triggerMode === "context"}
        fallback={<TriggerContext value={trigger}>{props.trigger}</TriggerContext>}
      >
        <div
          {...region()}
          role="group"
          aria-label={props.label}
          aria-keyshortcuts="Shift+F10 ContextMenu"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can focus an otherwise static context region
          tabindex={0}
        >
          {props.trigger}
        </div>
      </Show>
      <Show when={present()}>
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <Show when={api().open}>
              {/* Takes a press outside, which then only closes the menu. The focus stays in the
                menu until the menu hands it back to the trigger. */}
              {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
              <div
                class="acme-menu__underlay"
                style={underlayLayerStyle(api().getPositionerProps().style)}
                onMouseDown={(event) => event.preventDefault()}
              />
            </Show>
            <div
              ref={(element) => (positioner = element)}
              {...api().getPositionerProps()}
              class="acme-menu__positioner"
            >
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <div
                {...content}
                ref={(element) => (surface = element)}
                hidden={false}
                class={classes("acme-menu", props.class)}
              >
                <div
                  {...api().getListProps()}
                  ref={(element) => (list = element)}
                  class="acme-menu__list"
                >
                  <For each={props.items}>
                    {(item, index) => {
                      if (item === "separator")
                        return <div {...api().getSeparatorProps()} class="acme-menu__separator" />;
                      const itemProps = createItemProps(() =>
                        api().getItemProps({ value: String(index()), disabled: item.disabled }),
                      );
                      return (
                        <div {...itemProps()} class={menuItemClass(item.danger)}>
                          <Show when={item.icon}>
                            {(name) => (
                              <Icon icon={name()} size="sm" class="acme-menu__item-icon" />
                            )}
                          </Show>
                          <span class="flex-1">{item.label}</span>
                          <Show when={item.shortcut}>
                            <kbd class="acme-menu__shortcut">{item.shortcut}</kbd>
                          </Show>
                          {/* Named, so a screen reader hears the state that the check shows. */}
                          <Show when={item.selected}>
                            <Icon icon={check} size="sm" label={labels().stateSelected} />
                          </Show>
                        </div>
                      );
                    }}
                  </For>
                </div>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </>
  );
}
