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
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
import { Kbd } from "./Kbd.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";

export type { CommandPaletteItem } from "@acme/ui-core";

export type CommandPaletteProps = CommandPaletteBaseProps &
  RootProps & {
    onOpenChange?: (open: boolean) => void;
    onSelect?: (id: string) => void;
  };

/** Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients. */
export function CommandPalette(props: CommandPaletteProps) {
  const labels = useLabels();
  const {
    open,
    label,
    commands,
    placeholder,
    shortcut = true,
    onOpenChange,
    onSelect,
    className,
    style,
  } = props;
  const empty = props.empty ?? labels.noMatches;

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);
  const listId = useId();

  useEffect(() => {
    if (!shortcut) return;
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange?.(!open);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [shortcut, open, onOpenChange]);

  useEffect(() => {
    const opening = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!opening) return;
    setQuery("");
    setActiveIndex(firstEnabledCommandIndex(commands));
    inputRef.current?.focus();
  }, [open, commands]);

  if (!open) return null;

  const filtered = filterCommands(commands, query);
  const groups = groupCommands(filtered);
  const indexByItem = commandIndexMap(filtered);
  const clampedActive =
    activeIndex >= 0 && activeIndex < filtered.length && !filtered[activeIndex]?.disabled
      ? activeIndex
      : firstEnabledCommandIndex(filtered);

  const choose = (id: string) => {
    onSelect?.(id);
    onOpenChange?.(false);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (isCompositionKey(event.nativeEvent)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange?.(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(nextEnabledCommandIndex(filtered, clampedActive, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(nextEnabledCommandIndex(filtered, clampedActive, -1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(firstEnabledCommandIndex(filtered));
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(lastEnabledCommandIndex(filtered));
    } else if (event.key === "Enter" && clampedActive >= 0) {
      const target = filtered[clampedActive];
      if (target && !target.disabled) {
        event.preventDefault();
        choose(target.id);
      }
    }
  };

  const activeItem = clampedActive >= 0 ? filtered[clampedActive] : undefined;

  return (
    <Portal>
      <div
        {...rootAttributes(props)}
        className={classes(rootPart("CommandPalette"), className)}
        style={style}
      >
        <div
          className={COMMAND_PALETTE_PARTS.backdrop}
          aria-hidden="true"
          onClick={() => onOpenChange?.(false)}
        />
        <div className={COMMAND_PALETTE_PARTS.positioner}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className={COMMAND_PALETTE_PARTS.surface}
          >
            <div className={COMMAND_PALETTE_PARTS.search}>
              <Icon icon={search} size="sm" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
                aria-label={label}
                className={COMMAND_PALETTE_PARTS.input}
                placeholder={placeholder}
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onInputKeyDown}
              />
            </div>
            <div
              id={listId}
              role="listbox"
              aria-label={label}
              className={COMMAND_PALETTE_PARTS.list}
            >
              {filtered.length === 0 ? (
                <div className={COMMAND_PALETTE_PARTS.empty}>{empty}</div>
              ) : (
                groups.map((group) => (
                  <div
                    key={group.label ?? "__ungrouped"}
                    role={group.label ? "group" : undefined}
                    aria-label={group.label}
                    className={COMMAND_PALETTE_PARTS.group}
                  >
                    {group.label && (
                      <div className={COMMAND_PALETTE_PARTS.groupLabel}>{group.label}</div>
                    )}
                    {group.items.map((item) => {
                      const flatIndex = indexByItem.get(item) ?? -1;
                      const isActive = flatIndex === clampedActive;
                      return (
                        <button
                          key={item.id}
                          id={`${listId}-${item.id}`}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          aria-disabled={item.disabled || undefined}
                          data-active={isActive ? "true" : undefined}
                          className={COMMAND_PALETTE_PARTS.item}
                          onMouseEnter={() => {
                            if (!item.disabled) setActiveIndex(flatIndex);
                          }}
                          onClick={() => {
                            if (!item.disabled) choose(item.id);
                          }}
                        >
                          <span className={COMMAND_PALETTE_PARTS.itemText}>
                            <span className={COMMAND_PALETTE_PARTS.itemLabel}>{item.label}</span>
                            {item.description && (
                              <span className={COMMAND_PALETTE_PARTS.itemDescription}>
                                {item.description}
                              </span>
                            )}
                          </span>
                          {item.shortcut && <Kbd label={item.shortcut} />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
