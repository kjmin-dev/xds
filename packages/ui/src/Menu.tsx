import { space } from "@acme/tokens";
import { check, chevronRight } from "@acme/tokens/icons";
import {
  CLOSED_SUBMENU,
  chooseMenuItem,
  classes,
  clickSubmenuRow,
  contextMenuKey,
  contextRegionPress,
  firstMenuValue,
  keepListKeys,
  layoutRect,
  leaveEscapeToFields,
  type MenuBaseProps,
  type MenuItem,
  menuDirection,
  menuItemClass,
  menuItemValue,
  opensOnPress,
  pageDirection,
  readCssPx,
  rootAttributes,
  sameRowProps,
  submenuId,
  underlayLayerStyle,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { useMergedProps } from "./merged-props.ts";
import { useModalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { useSubmenu } from "./submenu.ts";
import { TriggerContext, type TriggerProps, useProvideTrigger } from "./trigger.ts";

export type { MenuItem } from "@acme/ui-core";

/** `className` and `style` are for the menu itself, the list that opens, not for its trigger. */
export type MenuProps = MenuBaseProps &
  RootProps & {
    /** The control that opens the menu: a Button or an IconButton. */
    trigger: ReactNode;
  };

/**
 * A list of actions that opens from a control. Choosing an item calls its `onSelect` and
 * closes the menu; a press outside or Escape closes it too, and focus goes back to the
 * trigger.
 *
 * The trigger reports that it opens a menu and whether the menu is open. The arrow keys move
 * the highlight and Enter chooses. An item with `items` opens them in a menu beside its row.
 */
export function Menu(props: MenuProps) {
  const { trigger, label, items, align = "start", className, style } = props;
  const id = useId();
  const [dir, setDir] = useState(pageDirection);
  const service = useMachine(menu.machine, {
    id,
    dir,
    // The menu's id is the app's when it gives one, and the trigger's `aria-controls` follows it.
    ids: { content: props.id, contextTrigger: `${id}:context` },
    finalFocusEl: () =>
      props.triggerMode === "context" ? document.getElementById(`${id}:context`) : null,
    "aria-label": label,
    positioning: {
      placement: `bottom-${align}`,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      getAnchorRect: (anchor) => (anchor instanceof HTMLElement ? layoutRect(anchor) : null),
    },
    onOpenChange: ({ open }) => {
      if (open) setDir(menuDirection(id));
    },
    onSelect: ({ value }) => chooseMenuItem(items, value),
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  });
  const api = menu.connect(service, normalizeProps);
  // The trigger keeps the page's own direction: `dir` is of when the menu last opened.
  const { dir: _triggerDir, ...triggerProps } = api.getTriggerProps();
  // Whether the last press on the trigger opened the menu, which its click must then not do.
  const pressOpened = useRef(false);
  const provided = useProvideTrigger(
    useMergedProps<TriggerProps>(triggerProps, {
      // Added to the control's own class; the trigger looks pressed while its menu is open.
      className: "acme-menu__trigger",
      // A mouse opens the menu as its button goes down; touch and pen open it on the click,
      // as Zag does.
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        pressOpened.current = opensOnPress(event) && !api.open;
        if (pressOpened.current) api.setOpen(true);
      },
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        // A click with no pointer behind it comes from a screen reader or a script.
        const pointer = event.detail !== 0;
        // The press opened the menu already. This handler runs before Zag's, which skips a
        // handled click. Not told by the click's pointer type: a browser may send the click
        // as a plain mouse event.
        if (pressOpened.current && pointer) {
          pressOpened.current = false;
          event.preventDefault();
          return;
        }
        if (pointer) return;
        // After the machine has opened the menu.
        requestAnimationFrame(() => {
          const now = menu.connect(service, normalizeProps);
          if (!now.open) return;
          const first = firstMenuValue(id, items);
          if (first !== undefined) now.setHighlightedValue(first);
        });
      },
    }),
    mergeProps,
  );
  // Zag's style for the region is left out: it keeps a mouse from selecting the region's text,
  // for the sake of a long press, which the stylesheet sees to for a finger alone.
  const { style: _style, dir: _regionDir, ...contextTrigger } = api.getContextTriggerProps();
  const region = mergeProps(contextTrigger, {
    className: "acme-menu__region",
    onPointerDown: contextRegionPress,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => contextMenuKey(event, align),
  });
  const positioner = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useModalPopover(api.open, () => positioner.current);
  const present = usePresence(api.open, () => [surface.current]);
  const content = useMergedProps(api.getContentProps(), {
    ...rootAttributes(props),
    className: classes("acme-menu", className),
    style,
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
      keepListKeys(event, list.current, ROWS, (value) => api.setHighlightedValue(value)),
  });
  const positionerProps = api.getPositionerProps();
  return (
    <>
      {props.triggerMode === "context" ? (
        <div
          {...region}
          role="group"
          aria-label={label}
          aria-keyshortcuts="Shift+F10 ContextMenu"
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users can focus an otherwise static context region
          tabIndex={0}
        >
          {trigger}
        </div>
      ) : (
        <TriggerContext value={provided}>{trigger}</TriggerContext>
      )}
      {present && (
        <Portal>
          {/* Nothing inside opens an overlay from a control outside it. */}
          <TriggerContext value={null}>
            {api.open && (
              // Takes a press outside, which then only closes the menu. The focus stays in the
              // menu until the menu hands it back to the trigger.
              // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is
              <div
                className="acme-menu__underlay"
                style={underlayLayerStyle(positionerProps.style)}
                onMouseDown={(event) => event.preventDefault()}
              />
            )}
            <div {...positionerProps} ref={positioner} className="acme-menu__positioner">
              {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
              <div {...content} ref={surface} hidden={false}>
                <div {...api.getListProps()} ref={list} className="acme-menu__list">
                  <MenuRows id={id} items={items} service={service} api={api} />
                </div>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      )}
    </>
  );
}

/** The rows the keys can be on. */
const ROWS = ".acme-menu__item:not([data-disabled])";

type MenuRowsProps = {
  /** The id of the menu they are in. */
  id: string;
  items: readonly MenuItem[];
  service: menu.Service;
  api: menu.Api;
};

/** The rows of the menu, or of a submenu. */
function MenuRows({ id, items, service, api }: MenuRowsProps) {
  // The service is made anew with each render, and each stands for the same machine. A submenu is
  // given the first, and so is not drawn again with every step of the highlight.
  const [menuService] = useState(service);
  return items.map((item, index) => {
    // A separator has nothing but its position to tell it apart, and neither has an item: two may
    // have the same label.
    if (item === "separator")
      return <div key={index} {...api.getSeparatorProps()} className="acme-menu__separator" />;
    const itemProps = api.getItemProps({
      value: menuItemValue(id, items, index),
      disabled: item.disabled,
    });
    if (!item.items) return <MenuRow key={index} item={item} itemProps={itemProps} />;
    return item.disabled ? (
      <MenuRow key={index} item={item} itemProps={{ ...itemProps, ...CLOSED_SUBMENU }} />
    ) : (
      <Submenu
        key={index}
        id={submenuId(id, index)}
        item={item}
        itemProps={itemProps}
        parent={menuService}
      />
    );
  });
}

type SubmenuProps = {
  id: string;
  item: Extract<MenuItem, { items: readonly MenuItem[] }>;
  itemProps: HTMLAttributes<HTMLElement>;
  parent: menu.Service;
};

/**
 * The row of an item that has `items`, and the menu it opens beside itself: when the pointer rests
 * on the row, at a press, and with the arrow key that points there, Enter or Space.
 */
const Submenu = memo(({ id, item, itemProps, parent }: SubmenuProps) => {
  const service = useSubmenu({
    id,
    label: item.label,
    parent,
    onSelect: ({ value }) => chooseMenuItem(item.items, value),
  });
  const api = menu.connect(service, normalizeProps);
  const surface = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const present = usePresence(api.open, () => [surface.current]);
  const content = useMergedProps(api.getContentProps(), {
    className: "acme-menu",
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent<HTMLElement>) =>
      keepListKeys(event, list.current, ROWS, (value) => api.setHighlightedValue(value)),
  });
  return (
    <>
      <MenuRow
        item={item}
        itemProps={mergeProps(itemProps, api.getTriggerProps(), {
          onClick: (event: MouseEvent) => clickSubmenuRow(event, service),
        })}
      />
      {present && (
        <Portal>
          <div {...api.getPositionerProps()} className="acme-menu__positioner">
            {/* Shown until its exit animation ends, as the menu itself is. */}
            <div {...content} ref={surface} hidden={false}>
              <div {...api.getListProps()} ref={list} className="acme-menu__list">
                <MenuRows id={id} items={item.items} service={service} api={api} />
              </div>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}, sameRowProps);

type MenuRowProps = {
  item: Exclude<MenuItem, "separator">;
  itemProps: HTMLAttributes<HTMLElement>;
};

/**
 * One item of the menu, drawn again only when what it shows changes (`sameRowProps`): the item's
 * `onSelect` is not drawn, and the machine calls the one in `items` when it is chosen.
 */
const MenuRow = memo(({ item, itemProps }: MenuRowProps) => {
  const labels = useLabels();
  return (
    <div {...itemProps} className={menuItemClass(item.danger)}>
      {item.icon && <Icon icon={item.icon} size="sm" className="acme-menu__item-icon" />}
      <span className="flex-1">{item.label}</span>
      {item.shortcut && <kbd className="acme-menu__shortcut">{item.shortcut}</kbd>}
      {/* Named, so a screen reader hears the state that the check shows. */}
      {item.selected && <Icon icon={check} size="sm" label={labels.stateSelected} />}
      {item.items && (
        <Icon icon={chevronRight} size="sm" className="acme-menu__item-icon acme-menu__chevron" />
      )}
    </div>
  );
}, sameRowProps);
