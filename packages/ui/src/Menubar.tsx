import { space } from "@acme/tokens";
import { chevronRight } from "@acme/tokens/icons";
import {
  CLOSED_SUBMENU,
  classes,
  clickSubmenuRow,
  clickMenubarName,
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
  rootAttributes,
  rootPart,
  sameRowProps,
  submenuId,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type PointerEvent,
  useId,
  useRef,
  useState,
} from "react";
import { useDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useMergedProps } from "./merged-props.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { useSubmenu } from "./submenu.ts";
import { TriggerContext } from "./trigger.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

export type MenubarProps = MenubarBaseProps &
  RootProps & {
    /** Called with the id of the item that is chosen. */
    onSelect?: (id: string) => void;
  };

/**
 * The menus of an application, side by side. The bar is one stop of the Tab key; the arrow keys
 * move across the names and, in an open menu, to the neighboring one. While a menu is open the
 * pointer opens the one whose name it is over. An item with `items` opens them in a menu beside
 * its row.
 */
export function Menubar(props: MenubarProps) {
  const { label, menus, onSelect, className, style } = props;
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const dir = useDirection(rootRef);
  const service = useMachine(menu.machine, {
    id,
    dir,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details) => onSelect?.(details.value),
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  });
  const api = menu.connect(service, normalizeProps);
  // The service is made anew with each render, and each stands for the same machine.
  const [barService] = useState(service);
  const [focused, setFocused] = useState<string>();
  const tabStop = menubarTabStop(menus, focused);
  const opened = openMenubarMenu(menus, api.triggerValue);
  const popup = useRef<HTMLDivElement>(null);
  const present = usePresence(api.open, () => [popup.current]);
  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      role="menubar"
      aria-label={label}
      className={classes(rootPart("Menubar"), className)}
      style={style}
    >
      {menus.map((each) => (
        <MenubarName
          key={each.id}
          triggerProps={api.getTriggerProps({ value: each.id })}
          tabStop={each.id === tabStop}
          onFocus={() => setFocused(each.id)}
          onPointerEnter={(event) => enterMenubarName(event, api, each)}
          onPress={(event) => pressMenubarName(event, api, each)}
          onPressEnd={(event, opened) => clickMenubarName(event, api, each, opened)}
        >
          {each.label}
        </MenubarName>
      ))}
      {present && opened && (
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            <div {...api.getPositionerProps()} className={MENUBAR_PARTS.positioner}>
              <div
                {...mergeProps(api.getContentProps(), {
                  className: MENUBAR_PARTS.popup,
                  "aria-activedescendant": highlightedSubmenuRow(id, opened, api.highlightedValue),
                  // This handler runs before Zag's.
                  onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
                    moveMenubarMenu(event, api, menus, id),
                })}
                ref={popup}
                // Shown through its exit animation; Zag would hide it as it closes.
                hidden={false}
              >
                <div {...api.getListProps()} className={MENUBAR_PARTS.list}>
                  <MenubarRows
                    // The rows of another menu are others, whatever their ids.
                    key={opened.id}
                    id={menubarMenuId(id, opened)}
                    items={opened.items}
                    service={service}
                    api={api}
                    bar={{ id, menus, service: barService }}
                  />
                </div>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      )}
    </div>
  );
}

type MenubarNameProps = {
  triggerProps: HTMLAttributes<HTMLButtonElement>;
  tabStop: boolean;
  onFocus: () => void;
  onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => void;
  /** Returns whether the press opened the menu. */
  onPress: (event: PointerEvent<HTMLButtonElement>) => boolean;
  /** Called with the click that ends the press, and what `onPress` returned. */
  onPressEnd: (event: MouseEvent<HTMLButtonElement>, opened: boolean) => void;
  children: string;
};

/** The name of one menu, which opens it. */
function MenubarName({
  triggerProps,
  tabStop,
  onFocus,
  onPointerEnter,
  onPress,
  onPressEnd,
  children,
}: MenubarNameProps) {
  const pressOpened = useRef(false);
  const merged = useMergedProps<HTMLAttributes<HTMLButtonElement>>(triggerProps, {
    onFocus,
    onPointerEnter,
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      pressOpened.current = onPress(event);
    },
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      onPressEnd(event, pressOpened.current);
      pressOpened.current = false;
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => moveMenubarName(event),
  });
  return (
    <button
      {...merged}
      type="button"
      role="menuitem"
      tabIndex={tabStop ? 0 : -1}
      className={MENUBAR_PARTS.trigger}
    >
      {children}
    </button>
  );
}

/** The bar, for what is done with a choice in a submenu, and the keys that go on from it. */
type Bar = { id: string; menus: readonly MenubarMenu[]; service: menu.Service };

type MenubarRowsProps = {
  /** The id of the menu they are in. */
  id: string;
  items: readonly MenubarItem[];
  service: menu.Service;
  api: menu.Api;
  bar: Bar;
};

/** The rows of the open menu, or of a submenu. */
function MenubarRows({ id, items, service, api, bar }: MenubarRowsProps) {
  // A submenu is given the first, and so is not drawn again with every step of the highlight.
  const [menuService] = useState(service);
  return items.map((item) => {
    if (item.separator)
      return <div key={item.id} {...api.getSeparatorProps()} className={MENUBAR_PARTS.separator} />;
    const itemProps = api.getItemProps({
      value: menubarItemValue(id, item),
      disabled: item.disabled,
    });
    if (!item.items) return <MenubarRow key={item.id} item={item} itemProps={itemProps} />;
    return item.disabled ? (
      <MenubarRow key={item.id} item={item} itemProps={{ ...itemProps, ...CLOSED_SUBMENU }} />
    ) : (
      <MenubarSubmenu
        key={item.id}
        id={submenuId(id, item.id)}
        item={item}
        items={item.items}
        itemProps={itemProps}
        parent={menuService}
        bar={bar}
      />
    );
  });
}

type MenubarSubmenuProps = {
  id: string;
  item: MenubarItem;
  items: readonly MenubarItem[];
  itemProps: HTMLAttributes<HTMLElement>;
  parent: menu.Service;
  bar: Bar;
};

/** The row of an item that has `items`, and the menu it opens beside itself. */
const MenubarSubmenu = memo((props: MenubarSubmenuProps) => {
  const { id, item, items, itemProps, parent, bar } = props;
  const service = useSubmenu({
    id,
    label: item.label,
    parent,
    // The bar's own, as it is when the item is chosen: this is drawn again only when what it shows
    // changes.
    onSelect: (details) => bar.service.prop("onSelect")?.(details),
  });
  const api = menu.connect(service, normalizeProps);
  const popup = useRef<HTMLDivElement>(null);
  const present = usePresence(api.open, () => [popup.current]);
  const content = mergeProps(api.getContentProps(), {
    className: MENUBAR_PARTS.popup,
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
      moveMenubarMenu(event, menu.connect(bar.service, normalizeProps), bar.menus, bar.id, true),
  });
  return (
    <>
      <MenubarRow
        item={item}
        itemProps={mergeProps(itemProps, api.getTriggerProps(), {
          onClick: (event: MouseEvent) => clickSubmenuRow(event, service),
        })}
      />
      {present && (
        <Portal>
          <div {...api.getPositionerProps()} className={MENUBAR_PARTS.positioner}>
            {/* Shown through its exit animation, as the menu itself is. */}
            <div {...content} ref={popup} hidden={false}>
              <div {...api.getListProps()} className={MENUBAR_PARTS.list}>
                <MenubarRows id={id} items={items} service={service} api={api} bar={bar} />
              </div>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}, sameRowProps);

type MenubarRowProps = { item: MenubarItem; itemProps: HTMLAttributes<HTMLElement> };

/** One item of the open menu, drawn again only when what it shows changes (`sameRowProps`). */
const MenubarRow = memo(({ item, itemProps }: MenubarRowProps) => {
  return (
    <div {...itemProps} className={menubarItemClass(item.danger)}>
      <span className={MENUBAR_PARTS.itemLabel}>{item.label}</span>
      {item.shortcut && <kbd className={MENUBAR_PARTS.shortcut}>{item.shortcut}</kbd>}
      {item.items && <Icon icon={chevronRight} size="sm" className={MENUBAR_PARTS.chevron} />}
    </div>
  );
}, sameRowProps);
