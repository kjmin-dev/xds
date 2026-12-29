import { space } from "@acme/tokens";
import { chevronRight } from "@acme/tokens/icons";
import {
  CLOSED_SUBMENU,
  classes,
  clickMenubarName,
  clickSubmenuRow,
  enterMenubarName,
  highlightedSubmenuRow,
  leaveEscapeToFields,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  type MenubarItem,
  type MenubarMenu,
  menubarItemClass,
  menubarItemValue,
  menubarMenuId,
  menubarTabStop,
  moveMenubarMenu,
  moveMenubarName,
  openMenubarMenu,
  pressMenubarName,
  readCssPx,
  rootPart,
  submenuId,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { type Accessor, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createSubmenu } from "./submenu.ts";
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
 * pointer opens the one whose name it is over. An item with `items` opens them in a menu beside
 * its row.
 */
export function Menubar(props: MenubarProps) {
  const id = createUniqueId();
  const { direction, directionRef } = createDirection();
  const service = useMachine(menu.machine, () => ({
    id,
    dir: direction(),
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details: menu.SelectionDetails) => props.onSelect?.(details.value),
    dismissable: leaveEscapeToFields,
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
    return mergeProps(api().getTriggerProps({ value: each.id }) as TriggerProps, {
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
    get "aria-activedescendant"() {
      return highlightedSubmenuRow(id, opened(), api().highlightedValue);
    },
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent & { currentTarget: HTMLElement }) =>
      moveMenubarMenu(event, api(), props.menus, id),
  });
  const bar: Bar = {
    id,
    get menus() {
      return props.menus;
    },
    service,
  };

  return (
    <div
      {...rootAttributes(props)}
      ref={directionRef}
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
                <div {...api().getListProps()} class={MENUBAR_PARTS.list}>
                  {/* Keyed: the rows of another menu are others, whatever their ids. */}
                  <Show when={opened()} keyed>
                    {(opened) => (
                      <MenubarRows
                        id={menubarMenuId(id, opened)}
                        items={opened.items}
                        service={service}
                        api={api}
                        bar={bar}
                      />
                    )}
                  </Show>
                </div>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
    </div>
  );
}

/** The bar, for what is done with a choice in a submenu, and the keys that go on from it. */
type Bar = {
  readonly id: string;
  readonly menus: readonly MenubarMenu[];
  readonly service: menu.Service;
};

type MenubarRowsProps = {
  /** The id of the menu they are in. */
  id: string;
  items: readonly MenubarItem[];
  service: menu.Service;
  api: Accessor<menu.Api>;
  bar: Bar;
};

/** The rows of the open menu, or of a submenu. */
function MenubarRows(props: MenubarRowsProps) {
  return (
    <For each={props.items}>
      {(item) => {
        if (item.separator)
          return <div {...props.api().getSeparatorProps()} class={MENUBAR_PARTS.separator} />;
        const itemProps = createItemProps(() => {
          const value = menubarItemValue(props.id, item);
          const row = props.api().getItemProps({ value, disabled: item.disabled });
          return item.items && item.disabled ? { ...row, ...CLOSED_SUBMENU } : row;
        });
        return item.items && !item.disabled ? (
          <MenubarSubmenu
            id={submenuId(props.id, item.id)}
            item={item}
            itemProps={itemProps}
            parent={props.service}
            bar={props.bar}
          />
        ) : (
          <MenubarRow item={item} itemProps={itemProps} />
        );
      }}
    </For>
  );
}

type RowItemProps = ReturnType<menu.Api["getItemProps"]>;

function MenubarRow(props: { item: MenubarItem; itemProps: Accessor<RowItemProps> }) {
  return (
    <div {...props.itemProps()} class={menubarItemClass(props.item.danger)}>
      <span class={MENUBAR_PARTS.itemLabel}>{props.item.label}</span>
      <Show when={props.item.shortcut}>
        {(shortcut) => <kbd class={MENUBAR_PARTS.shortcut}>{shortcut()}</kbd>}
      </Show>
      <Show when={props.item.items}>
        <Icon icon={chevronRight} size="sm" class={MENUBAR_PARTS.chevron} />
      </Show>
    </div>
  );
}

type MenubarSubmenuProps = {
  id: string;
  item: MenubarItem;
  itemProps: Accessor<RowItemProps>;
  parent: menu.Service;
  bar: Bar;
};

/** The row of an item that has `items`, and the menu it opens beside itself. */
function MenubarSubmenu(props: MenubarSubmenuProps) {
  const service = createSubmenu({
    get id() {
      return props.id;
    },
    get label() {
      return props.item.label;
    },
    get parent() {
      return props.parent;
    },
    onSelect: (details) => props.bar.service.prop("onSelect")?.(details),
  });
  const api = createMemo(() => menu.connect(service, normalizeProps));
  let popup: HTMLDivElement | undefined;
  const present = createPresence(
    () => api().open,
    () => [popup],
  );
  const itemProps = createItemProps(() =>
    mergeProps(props.itemProps(), api().getTriggerProps(), {
      onClick: (event: MouseEvent) => clickSubmenuRow(event, service),
    }),
  );
  const content = mergeProps(() => api().getContentProps(), {
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent & { currentTarget: HTMLElement }) => {
      const { id, menus, service } = props.bar;
      moveMenubarMenu(event, menu.connect(service, normalizeProps), menus, id, true);
    },
  });
  return (
    <>
      <MenubarRow item={props.item} itemProps={itemProps} />
      <Show when={present()}>
        <Portal>
          <div {...api().getPositionerProps()} class={MENUBAR_PARTS.positioner}>
            {/* Shown through its exit animation, as the menu itself is. */}
            <div
              {...content}
              ref={(element) => (popup = element)}
              hidden={false}
              class={MENUBAR_PARTS.popup}
            >
              <div {...api().getListProps()} class={MENUBAR_PARTS.list}>
                <MenubarRows
                  id={props.id}
                  items={props.item.items ?? []}
                  service={service}
                  api={api}
                  bar={props.bar}
                />
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </>
  );
}
