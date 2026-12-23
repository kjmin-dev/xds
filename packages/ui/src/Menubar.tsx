import { space } from "@acme/tokens";
import {
  classes,
  clickMenubarName,
  enterMenubarName,
  leaveEscapeToFields,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  type MenubarItem,
  menubarItemClass,
  menubarTabStop,
  moveMenubarMenu,
  moveMenubarName,
  openMenubarMenu,
  pressMenubarName,
  readCssPx,
  rootAttributes,
  rootPart,
  sameRowProps,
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
import { useMergedProps } from "./merged-props.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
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
 * pointer opens the one whose name it is over.
 */
export function Menubar(props: MenubarProps) {
  const { label, menus, onSelect, className, style } = props;
  const service = useMachine(menu.machine, {
    id: useId(),
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details) => onSelect?.(details.value),
    onEscapeKeyDown: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  });
  const api = menu.connect(service, normalizeProps);
  const [focused, setFocused] = useState<string>();
  const tabStop = menubarTabStop(menus, focused);
  const opened = openMenubarMenu(menus, api.triggerValue);
  const popup = useRef<HTMLDivElement>(null);
  const present = usePresence(api.open, () => [popup.current]);
  return (
    <div
      {...rootAttributes(props)}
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
                  // This handler runs before Zag's.
                  onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
                    moveMenubarMenu(event, api, menus),
                })}
                ref={popup}
                // Shown through its exit animation; Zag would hide it as it closes.
                hidden={false}
              >
                {opened.items.map((item) =>
                  item.separator ? (
                    <div
                      key={item.id}
                      {...api.getSeparatorProps()}
                      className={MENUBAR_PARTS.separator}
                    />
                  ) : (
                    <MenubarRow
                      key={`${opened.id}:${item.id}`}
                      item={item}
                      itemProps={api.getItemProps({ value: item.id, disabled: item.disabled })}
                    />
                  ),
                )}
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
  // Zag's handler for a press is left out: it keeps the press from focusing the name, and the
  // focus that comes back to it as the menu closes would then show the keyboard's ring.
  const { onPointerDown: _onPointerDown, ...trigger } = triggerProps;
  const merged = useMergedProps<HTMLAttributes<HTMLButtonElement>>(trigger, {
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

type MenubarRowProps = { item: MenubarItem; itemProps: HTMLAttributes<HTMLElement> };

/** One item of the open menu, drawn again only when what it shows changes (`sameRowProps`). */
const MenubarRow = memo(({ item, itemProps }: MenubarRowProps) => {
  return (
    <div {...itemProps} className={menubarItemClass(item.danger)}>
      <span className={MENUBAR_PARTS.itemLabel}>{item.label}</span>
      {item.shortcut && <kbd className={MENUBAR_PARTS.shortcut}>{item.shortcut}</kbd>}
    </div>
  );
}, sameRowProps);
