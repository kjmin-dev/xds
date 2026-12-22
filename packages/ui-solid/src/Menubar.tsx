import { space } from "@acme/tokens";
import {
  classes,
  clickMenubarName,
  enterMenubarName,
  leaveEscapeToFields,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  type MenubarMenu,
  menubarItemClass,
  menubarTabStop,
  moveMenubarMenu,
  moveMenubarName,
  openMenubarMenu,
  pressMenubarName,
  readCssPx,
  rootPart,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { TriggerContext, type TriggerProps } from "./trigger.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

export type MenubarProps = MenubarBaseProps &
  RootProps & {
    /** Called with the id of the item that is chosen. */
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("Menubar");

/**
 * The menus of an application, side by side. The bar is one stop of the Tab key; the arrow keys
 * move across the names and, in an open menu, to the neighboring one. While a menu is open the
 * pointer opens the one whose name it is over.
 */
export function Menubar(props: MenubarProps) {
  const id = createUniqueId();
  const service = useMachine(menu.machine, () => ({
    id,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details: menu.SelectionDetails) => props.onSelect?.(details.value),
    onEscapeKeyDown: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  }));
  const api = createMemo(() => menu.connect(service, normalizeProps));
  const [focused, setFocused] = createSignal<string>();
  const tabStop = createMemo(() => menubarTabStop(props.menus, focused()));
  // A memo: the machine's api changes with every step of the highlight, and the list would be
  // drawn again with each.
  const opened = createMemo(() => openMenubarMenu(props.menus, api().triggerValue));
  let popup: HTMLDivElement | undefined;
  const present = createPresence(
    () => api().open,
    () => [popup],
  );
  // Whether the last press on a name opened its menu, which its click must then leave open.
  let pressOpened = false;
  const nameProps = (each: MenubarMenu) => {
    // Zag's handler for a press is left out: it keeps the press from focusing the name, and the
    // focus that comes back to it as the menu closes would then show the keyboard's ring.
    const { onPointerDown: _onPointerDown, ...trigger } = api().getTriggerProps({
      value: each.id,
    }) as TriggerProps;
    return mergeProps(trigger, {
      onFocus: () => setFocused(each.id),
      onPointerEnter: (event: PointerEvent) => enterMenubarName(event, api(), each),
      onPointerDown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
        pressOpened = pressMenubarName(event, api(), each);
      },
      onClick: (event: MouseEvent) => {
        clickMenubarName(event, api(), each, pressOpened);
        pressOpened = false;
      },
      onKeyDown: (event: KeyboardEvent) => moveMenubarName(event),
    });
  };
  const content = mergeProps(() => api().getContentProps(), {
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent) => moveMenubarMenu(event, api(), props.menus),
  });

  return (
    <div
      {...rootAttributes(props)}
      role="menubar"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <For each={props.menus}>
        {(each) => (
          <button
            {...nameProps(each)}
            type="button"
            role="menuitem"
            tabindex={each.id === tabStop() ? 0 : -1}
            class={MENUBAR_PARTS.trigger}
          >
            {each.label}
          </button>
        )}
      </For>
      <Show when={present() && opened() !== undefined}>
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <div {...api().getPositionerProps()} class={MENUBAR_PARTS.positioner}>
              {/* Shown through its exit animation; Zag would hide it as it closes. */}
              <div
                {...content}
                ref={(element) => (popup = element)}
                hidden={false}
                class={MENUBAR_PARTS.popup}
              >
                <For each={opened()?.items ?? []}>
                  {(item) => {
                    if (item.separator)
                      return <div {...api().getSeparatorProps()} class={MENUBAR_PARTS.separator} />;
                    const itemProps = createItemProps(() =>
                      api().getItemProps({ value: item.id, disabled: item.disabled }),
                    );
                    return (
                      <div {...itemProps()} class={menubarItemClass(item.danger)}>
                        <span class={MENUBAR_PARTS.itemLabel}>{item.label}</span>
                        <Show when={item.shortcut}>
                          {(shortcut) => <kbd class={MENUBAR_PARTS.shortcut}>{shortcut()}</kbd>}
                        </Show>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </div>
  );
}
