import { search } from "@acme/tokens/icons";
import {
  COMMAND_PALETTE_PARTS,
  type CommandPaletteBaseProps,
  classes,
  commandIndexMap,
  filterCommands,
  firstEnabledCommandIndex,
  groupCommands,
  isCompositionKey,
  lastEnabledCommandIndex,
  nextEnabledCommandIndex,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { Kbd } from "./Kbd.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { CommandPaletteItem } from "@acme/ui-core";

export type CommandPaletteProps = CommandPaletteBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("CommandPalette");

export function CommandPalette(props: CommandPaletteProps) {
  const labels = useLabels();
  const [query, setQuery] = createSignal("");
  const [activeIndex, setActiveIndex] = createSignal(0);
  const listId = createUniqueId();
  let inputEl: HTMLInputElement | undefined;

  const emptyText = () => props.empty ?? labels().noMatches;
  const filtered = createMemo(() => (props.open ? filterCommands(props.commands, query()) : []));
  const groups = createMemo(() => (props.open ? groupCommands(filtered()) : []));
  // Key groups by their primitive label so filtering keeps existing group and item DOM nodes
  // mounted instead of recreating them when `groupCommands` returns fresh wrapper objects.
  const groupKeys = createMemo<readonly (string | undefined)[]>(
    () => groups().map((group) => group.label),
    {
      equals: (prev, next) =>
        prev.length === next.length && prev.every((label, index) => label === next[index]),
    },
  );
  const groupItemsByKey = createMemo(
    () => new Map(groups().map((group) => [group.label, group.items])),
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

  createEffect(
    () => props.open,
    (isOpen) => {
      if (!isOpen) return;
      setQuery("");
      setActiveIndex(firstEnabledCommandIndex(props.commands));
      queueMicrotask(() => inputEl?.focus());
    },
  );

  const choose = (id: string) => {
    props.onSelect?.(id);
    props.onOpenChange?.(false);
  };

  const onInputKeyDown = (event: KeyboardEvent) => {
    if (isCompositionKey(event)) return;
    const items = filtered();
    const current = clampedActive();
    if (event.key === "Escape") {
      event.preventDefault();
      props.onOpenChange?.(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(nextEnabledCommandIndex(items, current, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(nextEnabledCommandIndex(items, current, -1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(firstEnabledCommandIndex(items));
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(lastEnabledCommandIndex(items));
    } else if (event.key === "Enter" && current >= 0) {
      const target = items[current];
      if (target && !target.disabled) {
        event.preventDefault();
        choose(target.id);
      }
    }
  };

  return (
    <Show when={props.open}>
      <Portal>
        <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
          <div
            class={COMMAND_PALETTE_PARTS.backdrop}
            aria-hidden="true"
            onClick={() => props.onOpenChange?.(false)}
          />
          <div class={COMMAND_PALETTE_PARTS.positioner}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label={props.label}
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
                    setActiveIndex(0);
                  }}
                  onKeyDown={onInputKeyDown}
                />
              </div>
              <div
                id={listId}
                role="listbox"
                aria-label={props.label}
                class={COMMAND_PALETTE_PARTS.list}
              >
                <Show
                  when={filtered().length > 0}
                  fallback={<div class={COMMAND_PALETTE_PARTS.empty}>{emptyText()}</div>}
                >
                  <For each={groupKeys()}>
                    {(groupLabel) => {
                      const groupItems = createMemo(() => groupItemsByKey().get(groupLabel) ?? []);
                      return (
                        <div
                          role={groupLabel ? "group" : undefined}
                          aria-label={groupLabel}
                          class={COMMAND_PALETTE_PARTS.group}
                        >
                          <Show when={groupLabel}>
                            <div class={COMMAND_PALETTE_PARTS.groupLabel}>{groupLabel}</div>
                          </Show>
                          <For each={groupItems()}>
                            {(item) => {
                              const isActive = createMemo(
                                () => (indexByItem().get(item) ?? -1) === clampedActive(),
                              );
                              return (
                                <button
                                  id={`${listId}-${item.id}`}
                                  type="button"
                                  role="option"
                                  aria-selected={isActive() ? "true" : "false"}
                                  aria-disabled={item.disabled ? "true" : undefined}
                                  data-active={isActive() ? "true" : undefined}
                                  class={COMMAND_PALETTE_PARTS.item}
                                  onMouseEnter={() => {
                                    if (!item.disabled) {
                                      setActiveIndex(indexByItem().get(item) ?? -1);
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
