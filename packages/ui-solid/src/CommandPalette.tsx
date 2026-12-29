import { search } from "@acme/tokens/icons";
import {
  COMMAND_PALETTE_PARTS,
  COMMAND_PALETTE_ROWS,
  type CommandPaletteBaseProps,
  type CommandPaletteItem,
  captureFocusOrigin,
  classes,
  commandIndexMap,
  commandLines,
  commandPaletteKey,
  commandPaletteOptions,
  createCommandScroller,
  filterCommands,
  firstEnabledCommandIndex,
  focusPaletteField,
  drawnCommandGroups,
  isVirtual,
  keepComposedEscape,
  pointerMoved,
  revealCommand,
  revealCommandLine,
  rootPart,
  trackPointerFocus,
  createQueryTeller,
  dialogMachine,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/solid";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
} from "solid-js";
import { Icon } from "./Icon.tsx";
import { Kbd } from "./Kbd.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type { CommandPaletteItem } from "@acme/ui-core";

export type CommandPaletteProps = CommandPaletteBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
    onSelect?: (id: string) => void;
    /**
     * Called with what is in the field each time the person types, and with "" as the palette
     * opens again, where its field is empty.
     */
    onQueryChange?: (query: string) => void;
  };

const ROOT = rootPart("CommandPalette");

/**
 * Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients. The focus
 * goes to its field and stays inside, and returns to where it was when it closes.
 *
 * With very many commands (`VIRTUAL_ROWS_FROM`) the list draws only the rows in view, each on
 * lines that do not wrap, and each says where it is among the ones that match.
 */
export function CommandPalette(props: CommandPaletteProps) {
  const labels = useLabels();
  const [query, setQuery] = createSignal("");
  const tellQuery = createQueryTeller();
  const [activeIndex, setActiveIndex] = createSignal(0);
  const listId = createUniqueId();
  const id = createUniqueId();
  let inputEl: HTMLInputElement | undefined;
  let surface: HTMLDivElement | undefined;
  let list: HTMLDivElement | undefined;
  let opener: HTMLElement | null = null;

  const emptyText = () =>
    props.loading ? labels().stateLoading : (props.empty ?? labels().noMatches);
  const filtered = createMemo(() =>
    props.open ? filterCommands(props.commands, (props.filter ?? true) ? query() : "") : [],
  );
  const indexByItem = createMemo(() => commandIndexMap(filtered()));
  const clampedActive = createMemo(() => {
    const items = filtered();
    const idx = activeIndex();
    if (idx >= 0 && idx < items.length && !items[idx]?.disabled) return idx;
    return firstEnabledCommandIndex(items);
  });
  const activeItem = createMemo(() => {
    const idx = clampedActive();
    return idx >= 0 ? filtered()[idx] : undefined;
  });

  createEffect(
    () => [props.shortcut ?? true, props.open] as const,
    ([shortcutEnabled, isOpen]) => {
      if (!shortcutEnabled) return;
      const onGlobalKey = (event: KeyboardEvent) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          props.onOpenChange?.(!isOpen);
        }
      };
      window.addEventListener("keydown", onGlobalKey);
      return () => window.removeEventListener("keydown", onGlobalKey);
    },
  );

  onSettled(() => {
    trackPointerFocus();
  });
  createEffect(
    () => props.open,
    (isOpen) => {
      if (!isOpen) return;
      opener = captureFocusOrigin(surface);
      setQuery("");
      tellQuery("", props.onQueryChange);
      setActiveIndex(firstEnabledCommandIndex(props.commands));
      return keepComposedEscape();
    },
  );
  const service = useMachine(dialogMachine, () => ({
    id,
    ...commandPaletteOptions({
      open: props.open,
      label: props.label,
      onOpenChange: (open) => props.onOpenChange?.(open),
    }),
    initialFocusEl: () => inputEl ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = createMemo(() => dialog.connect(service, normalizeProps));
  const isOpen = createMemo(() => api().open);

  const lines = createMemo(() => commandLines(filtered()));
  const scroller = createCommandScroller();
  // By all the commands, not the ones that match: the list is drawn one way however far what the
  // person typed has narrowed it.
  const virtual = createMemo(() => isVirtual(props.commands));
  const rows = createVirtualRows(
    scroller,
    virtual,
    lines,
    isOpen,
    () => list,
    COMMAND_PALETTE_ROWS,
  );
  const groups = createMemo(() => drawnCommandGroups(rows.items()));
  // Key groups by their primitive label so filtering keeps existing group and item DOM nodes
  // mounted instead of recreating them when `drawnCommandGroups` returns fresh wrapper objects.
  const groupKeys = createMemo<readonly (string | undefined)[]>(
    () => groups().map((group) => group.label),
    {
      equals: (prev, next) =>
        prev.length === next.length && prev.every((label, index) => label === next[index]),
    },
  );
  const groupByKey = createMemo(() => new Map(groups().map((group) => [group.label, group])));

  createEffect(isOpen, (open) =>
    open && inputEl ? focusPaletteField(inputEl, () => opener) : undefined,
  );

  const choose = (id: string) => {
    props.onSelect?.(id);
    props.onOpenChange?.(false);
  };

  const reveal = (command?: CommandPaletteItem) => {
    if (virtual()) revealCommandLine(scroller, lines(), command);
    else revealCommand(listId, command?.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const action = commandPaletteKey(event, filtered(), clampedActive());
    if (!action) return;
    event.preventDefault();
    if (action.type === "choose") {
      choose(action.id);
      return;
    }
    setActiveIndex(action.index);
    reveal(filtered()[action.index]);
    // The field names the highlighted command to assistive technology.
    inputEl?.focus();
  };

  return (
    <Show when={isOpen()}>
      <Portal>
        <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
          <div {...api().getBackdropProps()} class={COMMAND_PALETTE_PARTS.backdrop} />
          <div {...api().getPositionerProps()} class={COMMAND_PALETTE_PARTS.positioner}>
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a dialog, by the role among Zag's props */}
            <div
              {...api().getContentProps()}
              ref={(element) => (surface = element)}
              onKeyDown={onKeyDown}
              class={COMMAND_PALETTE_PARTS.surface}
            >
              <div class={COMMAND_PALETTE_PARTS.search}>
                <Icon icon={search} size="sm" />
                <input
                  ref={(el) => {
                    inputEl = el;
                  }}
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={activeItem() ? `${listId}-${activeItem()?.id}` : undefined}
                  aria-label={props.label}
                  class={COMMAND_PALETTE_PARTS.input}
                  placeholder={props.placeholder}
                  value={query()}
                  onInput={(event) => {
                    setQuery(event.currentTarget.value);
                    tellQuery(event.currentTarget.value, props.onQueryChange);
                    setActiveIndex(0);
                    reveal();
                  }}
                />
              </div>
              <div
                id={listId}
                ref={(element) => (list = element)}
                role="listbox"
                aria-label={props.label}
                aria-busy={props.loading ? "true" : undefined}
                data-virtual={virtual() ? "" : undefined}
                style={rows.style()}
                class={COMMAND_PALETTE_PARTS.list}
              >
                <Show
                  when={filtered().length > 0}
                  fallback={<div class={COMMAND_PALETTE_PARTS.empty}>{emptyText()}</div>}
                >
                  <For each={groupKeys()}>
                    {(groupLabel) => {
                      const groupItems = createMemo(
                        () => groupByKey().get(groupLabel)?.items ?? [],
                      );
                      return (
                        <div
                          role={groupLabel ? "group" : undefined}
                          aria-label={groupLabel}
                          class={COMMAND_PALETTE_PARTS.group}
                        >
                          <Show when={groupByKey().get(groupLabel)?.named}>
                            <div data-row="heading" class={COMMAND_PALETTE_PARTS.groupLabel}>
                              {groupLabel}
                            </div>
                          </Show>
                          <For each={groupItems()}>
                            {(item) => {
                              const index = createMemo(() => indexByItem().get(item) ?? -1);
                              const isActive = createMemo(() => index() === clampedActive());
                              return (
                                <button
                                  id={`${listId}-${item.id}`}
                                  type="button"
                                  role="option"
                                  // The arrow keys reach it, from the field.
                                  tabindex={-1}
                                  aria-selected={isActive() ? "true" : "false"}
                                  aria-disabled={item.disabled ? "true" : undefined}
                                  aria-setsize={virtual() ? filtered().length : undefined}
                                  aria-posinset={virtual() ? index() + 1 : undefined}
                                  data-row={item.description ? "described" : undefined}
                                  data-active={isActive() ? "true" : undefined}
                                  class={COMMAND_PALETTE_PARTS.item}
                                  onMouseMove={(event) => {
                                    if (!item.disabled && pointerMoved(event)) {
                                      setActiveIndex(index());
                                    }
                                  }}
                                  onClick={() => {
                                    if (!item.disabled) choose(item.id);
                                  }}
                                >
                                  <span class={COMMAND_PALETTE_PARTS.itemText}>
                                    <span class={COMMAND_PALETTE_PARTS.itemLabel}>
                                      {item.label}
                                    </span>
                                    <Show when={item.description}>
                                      <span class={COMMAND_PALETTE_PARTS.itemDescription}>
                                        {item.description}
                                      </span>
                                    </Show>
                                  </span>
                                  <Show when={item.shortcut}>
                                    {(shortcut) => <Kbd label={shortcut()} />}
                                  </Show>
                                </button>
                              );
                            }}
                          </For>
                        </div>
                      );
                    }}
                  </For>
                </Show>
              </div>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
}
