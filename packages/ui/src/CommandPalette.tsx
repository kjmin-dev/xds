import { search } from "@acme/tokens/icons";
import {
  COMMAND_PALETTE_PARTS,
  COMMAND_PALETTE_ROWS,
  type CommandPaletteBaseProps,
  captureFocusOrigin,
  classes,
  commandIndexMap,
  commandLines,
  commandPaletteKey,
  commandPaletteOptions,
  createCommandScroller,
  createQueryTeller,
  dialogMachine,
  drawnCommandGroups,
  filterCommands,
  firstEnabledCommandIndex,
  focusPaletteField,
  isVirtual,
  keepComposedEscape,
  pointerMoved,
  revealCommand,
  revealCommandLine,
  rootAttributes,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
import { Kbd } from "./Kbd.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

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

/**
 * Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients. The focus
 * goes to its field and stays inside, and returns to where it was when it closes.
 *
 * With very many commands (`VIRTUAL_ROWS_FROM`) the list draws only the rows in view, each on
 * lines that do not wrap, and each says where it is among the ones that match.
 */
export function CommandPalette(props: CommandPaletteProps) {
  const labels = useLabels();
  const {
    open,
    label,
    commands,
    placeholder,
    shortcut = true,
    filter = true,
    loading = false,
    onQueryChange,
    onOpenChange,
    onSelect,
    className,
    style,
  } = props;
  const empty = props.empty ?? labels.noMatches;

  const [query, setQuery] = useState("");
  const [tellQuery] = useState(createQueryTeller);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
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
    trackPointerFocus();
  }, []);
  useLayoutEffect(() => {
    const opening = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!opening) return;
    openerRef.current = captureFocusOrigin(surfaceRef.current);
    setQuery("");
    tellQuery("", onQueryChange);
    setActiveIndex(firstEnabledCommandIndex(commands));
  }, [open, commands, tellQuery, onQueryChange]);
  useEffect(() => (open ? keepComposedEscape() : undefined), [open]);
  const service = useMachine(dialogMachine, {
    id: useId(),
    ...commandPaletteOptions({ open, label, onOpenChange }),
    initialFocusEl: () => inputRef.current,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (openerRef.current?.isConnected ? openerRef.current : null),
  });
  const api = dialog.connect(service, normalizeProps);
  useLayoutEffect(() => {
    if (!api.open || !inputRef.current) return;
    return focusPaletteField(inputRef.current, () => openerRef.current);
  }, [api.open]);

  const shown = api.open;
  const filtered = useMemo(
    () => (shown ? filterCommands(commands, filter ? query : "") : []),
    [shown, commands, filter, query],
  );
  const lines = useMemo(() => commandLines(filtered), [filtered]);
  const indexByItem = useMemo(() => commandIndexMap(filtered), [filtered]);
  const [scroller] = useState(createCommandScroller);
  // By all the commands, not the ones that match: the list is drawn one way however far what the
  // person typed has narrowed it.
  const virtual = isVirtual(commands);
  const rows = useVirtualRows(
    scroller,
    virtual,
    lines,
    shown,
    () => listRef.current,
    COMMAND_PALETTE_ROWS,
  );

  if (!shown) return null;

  const clampedActive =
    activeIndex >= 0 && activeIndex < filtered.length && !filtered[activeIndex]?.disabled
      ? activeIndex
      : firstEnabledCommandIndex(filtered);

  const choose = (id: string) => {
    onSelect?.(id);
    onOpenChange?.(false);
  };

  const reveal = (command?: (typeof filtered)[number]) => {
    if (virtual) revealCommandLine(scroller, lines, command);
    else revealCommand(listId, command?.id);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const action = commandPaletteKey(event.nativeEvent, filtered, clampedActive);
    if (!action) return;
    event.preventDefault();
    if (action.type === "choose") {
      choose(action.id);
      return;
    }
    setActiveIndex(action.index);
    reveal(filtered[action.index]);
    // The field names the highlighted command to assistive technology.
    inputRef.current?.focus();
  };

  const activeItem = clampedActive >= 0 ? filtered[clampedActive] : undefined;

  return (
    <Portal>
      <div
        {...rootAttributes(props)}
        className={classes(rootPart("CommandPalette"), className)}
        style={style}
      >
        <div {...api.getBackdropProps()} className={COMMAND_PALETTE_PARTS.backdrop} />
        <div {...api.getPositionerProps()} className={COMMAND_PALETTE_PARTS.positioner}>
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a dialog, by the role among Zag's props */}
          <div
            {...api.getContentProps()}
            ref={surfaceRef}
            onKeyDown={onKeyDown}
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
                  tellQuery(event.currentTarget.value, onQueryChange);
                  setActiveIndex(0);
                  reveal();
                }}
              />
            </div>
            <div
              id={listId}
              ref={listRef}
              role="listbox"
              aria-label={label}
              aria-busy={loading || undefined}
              data-virtual={virtual ? "" : undefined}
              style={rows.style}
              className={COMMAND_PALETTE_PARTS.list}
            >
              {filtered.length === 0 ? (
                <div className={COMMAND_PALETTE_PARTS.empty}>
                  {loading ? labels.stateLoading : empty}
                </div>
              ) : (
                drawnCommandGroups(rows.items).map((group) => (
                  <div
                    key={group.label ?? "__ungrouped"}
                    role={group.label ? "group" : undefined}
                    aria-label={group.label}
                    className={COMMAND_PALETTE_PARTS.group}
                  >
                    {group.named && (
                      <div data-row="heading" className={COMMAND_PALETTE_PARTS.groupLabel}>
                        {group.label}
                      </div>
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
                          // The arrow keys reach it, from the field.
                          tabIndex={-1}
                          aria-selected={isActive}
                          aria-disabled={item.disabled || undefined}
                          aria-setsize={virtual ? filtered.length : undefined}
                          aria-posinset={virtual ? flatIndex + 1 : undefined}
                          data-row={item.description ? "described" : undefined}
                          data-active={isActive ? "true" : undefined}
                          className={COMMAND_PALETTE_PARTS.item}
                          onMouseMove={(event) => {
                            if (!item.disabled && pointerMoved(event)) setActiveIndex(flatIndex);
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
