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
  submenuId,
  underlayLayerStyle,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import {
  type Accessor,
  createMemo,
  createSignal,
  createUniqueId,
  type Element,
  For,
  Show,
} from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { modalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createSubmenu } from "./submenu.ts";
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
 * the highlight and Enter chooses. An item with `items` opens them in a menu beside its row.
 *
 * Its `class` and `style` are the menu's surface's, which is in the page only while it is open.
 */
export function Menu(props: MenuProps) {
  const id = createUniqueId();
  const [dir, setDir] = createSignal(pageDirection());
  const service = useMachine(menu.machine, () => ({
    id,
    dir: dir(),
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
    onOpenChange: ({ open }: menu.OpenChangeDetails) => {
      if (open) setDir(menuDirection(id));
    },
    onSelect: ({ value }: menu.SelectionDetails) => chooseMenuItem(props.items, value),
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  }));
  const api = createMemo(() => menu.connect(service, normalizeProps));
  // Whether the last press on the trigger opened the menu, which its click must then not do.
  let pressOpened = false;
  const trigger = provideTrigger(() => {
    // The trigger keeps the page's own direction: `dir` is of when the menu last opened.
    const { dir: _dir, ...triggerProps } = api().getTriggerProps() as TriggerProps;
    return mergeProps(triggerProps, {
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
          const first = firstMenuValue(id, props.items);
          if (first !== undefined) api().setHighlightedValue(first);
        });
      },
    });
  }, mergeProps);
  const region = createMemo(() => {
    // Zag's style for the region is left out: it keeps a mouse from selecting the region's text,
    // for the sake of a long press, which the stylesheet sees to for a finger alone.
    const { style: _style, dir: _dir, ...rest } = api().getContextTriggerProps();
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
      keepListKeys(event, list, ROWS, (value) => api().setHighlightedValue(value)),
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
                  <MenuRows id={id} items={props.items} service={service} api={api} />
                </div>
              </div>
            </div>
          </TriggerContext>
        </Portal>
      </Show>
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
  api: Accessor<menu.Api>;
};

/** The rows of the menu, or of a submenu. */
function MenuRows(props: MenuRowsProps) {
  return (
    <For each={props.items}>
      {(item, index) => {
        if (item === "separator")
          return <div {...props.api().getSeparatorProps()} class="acme-menu__separator" />;
        const itemProps = createItemProps(() => {
          const value = menuItemValue(props.id, props.items, index());
          const row = props.api().getItemProps({ value, disabled: item.disabled });
          return item.items && item.disabled ? { ...row, ...CLOSED_SUBMENU } : row;
        });
        return item.items && !item.disabled ? (
          <Submenu
            id={submenuId(props.id, index())}
            item={item}
            itemProps={itemProps}
            parent={props.service}
          />
        ) : (
          <MenuRow item={item} itemProps={itemProps} />
        );
      }}
    </For>
  );
}

type RowItemProps = ReturnType<menu.Api["getItemProps"]>;

function MenuRow(props: {
  item: Exclude<MenuItem, "separator">;
  itemProps: Accessor<RowItemProps>;
}) {
  const labels = useLabels();
  return (
    <div {...props.itemProps()} class={menuItemClass(props.item.danger)}>
      <Show when={props.item.icon}>
        {(name) => <Icon icon={name()} size="sm" class="acme-menu__item-icon" />}
      </Show>
      <span class="flex-1">{props.item.label}</span>
      <Show when={props.item.shortcut}>
        <kbd class="acme-menu__shortcut">{props.item.shortcut}</kbd>
      </Show>
      {/* Named, so a screen reader hears the state that the check shows. */}
      <Show when={props.item.selected}>
        <Icon icon={check} size="sm" label={labels().stateSelected} />
      </Show>
      <Show when={props.item.items}>
        <Icon icon={chevronRight} size="sm" class="acme-menu__item-icon acme-menu__chevron" />
      </Show>
    </div>
  );
}

type SubmenuProps = {
  id: string;
  item: Extract<MenuItem, { items: readonly MenuItem[] }>;
  itemProps: Accessor<RowItemProps>;
  parent: menu.Service;
};

/**
 * The row of an item that has `items`, and the menu it opens beside itself: when the pointer rests
 * on the row, at a press, and with the arrow key that points there, Enter or Space.
 */
function Submenu(props: SubmenuProps) {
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
    onSelect: ({ value }) => chooseMenuItem(props.item.items, value),
  });
  const api = createMemo(() => menu.connect(service, normalizeProps));
  let surface: HTMLDivElement | undefined;
  let list: HTMLDivElement | undefined;
  const present = createPresence(
    () => api().open,
    () => [surface],
  );
  const itemProps = createItemProps(() =>
    mergeProps(props.itemProps(), api().getTriggerProps(), {
      onClick: (event: MouseEvent) => clickSubmenuRow(event, service),
    }),
  );
  const content = mergeProps(() => api().getContentProps(), {
    // This handler runs before Zag's.
    onKeyDown: (event: KeyboardEvent) =>
      keepListKeys(event, list, ROWS, (value) => api().setHighlightedValue(value)),
  });
  return (
    <>
      <MenuRow item={props.item} itemProps={itemProps} />
      <Show when={present()}>
        <Portal>
          <div {...api().getPositionerProps()} class="acme-menu__positioner">
            {/* Shown until its exit animation ends, as the menu itself is. */}
            <div
              {...content}
              ref={(element) => (surface = element)}
              hidden={false}
              class="acme-menu"
            >
              <div
                {...api().getListProps()}
                ref={(element) => (list = element)}
                class="acme-menu__list"
              >
                <MenuRows id={props.id} items={props.item.items} service={service} api={api} />
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </>
  );
}
