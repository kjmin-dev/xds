<!--
  @component
  Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients. The focus goes
  to its field and stays inside, and returns to where it was when it closes.

  With very many commands (`VIRTUAL_ROWS_FROM`) the list draws only the rows in view, each on lines
  that do not wrap, and each says where it is among the ones that match.
-->
<script module lang="ts">
  import type { CommandPaletteBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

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
</script>

<script lang="ts">
  import { search } from "@acme/tokens/icons";
  import {
    COMMAND_PALETTE_PARTS,
    COMMAND_PALETTE_ROWS,
    type CommandPaletteItem,
    captureFocusOrigin,
    classes,
    commandIndexMap,
    commandLines,
    commandPaletteKey,
    commandPaletteOptions,
    createCommandScroller,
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
    createQueryTeller,
    dialogMachine,
  } from "@acme/ui-core";
  import * as dialog from "@zag-js/dialog";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";
  import Kbd from "./Kbd.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  let {
    open,
    label,
    commands,
    placeholder,
    empty,
    shortcut = true,
    filter = true,
    loading = false,
    onQueryChange,
    onOpenChange,
    onSelect,
    class: className,
    style,
    ...rest
  }: CommandPaletteProps = $props();

  const labels = useLabels();
  const baseId = $props.id();
  const listId = `${baseId}-list`;
  let query = $state("");
  const tellQuery = createQueryTeller();
  let activeIndex = $state(0);
  let inputEl = $state<HTMLInputElement>();
  let surface = $state<HTMLDivElement>();
  let list = $state<HTMLDivElement>();
  let opener: HTMLElement | null = null;

  const emptyText = $derived(loading ? labels().stateLoading : (empty ?? labels().noMatches));
  const filtered = $derived(open ? filterCommands(commands, filter ? query : "") : []);
  const lines = $derived(commandLines(filtered));
  const scroller = createCommandScroller();
  // By all the commands, not the ones that match: the list is drawn one way however far what the
  // person typed has narrowed it.
  const virtual = $derived(isVirtual(commands));
  const rows = createVirtualRows(
    scroller,
    () => virtual,
    () => lines,
    () => open,
    () => list,
    COMMAND_PALETTE_ROWS,
  );
  const groups = $derived(drawnCommandGroups(rows.items));
  const indexByItem = $derived(commandIndexMap(filtered));
  const clampedActive = $derived(
    activeIndex >= 0 && activeIndex < filtered.length && !filtered[activeIndex]?.disabled
      ? activeIndex
      : firstEnabledCommandIndex(filtered),
  );
  const activeItem = $derived(clampedActive >= 0 ? filtered[clampedActive] : undefined);

  $effect(() => {
    if (!shortcut) return;
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange?.(!open);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  });

  // Only as it opens: commands that arrive while it is open leave what was typed. Derived,
  // since `open` may be read from an object that changes with the commands.
  const isOpen = $derived(open);
  $effect.pre(() => {
    trackPointerFocus();
    if (!isOpen) return;
    opener = untrack(() => captureFocusOrigin(surface));
    query = "";
    untrack(() => tellQuery("", onQueryChange));
    activeIndex = firstEnabledCommandIndex(untrack(() => commands));
    return keepComposedEscape();
  });
  const service = useMachine(dialogMachine, () => ({
    id: baseId,
    ...commandPaletteOptions({ open, label, onOpenChange: (next) => onOpenChange?.(next) }),
    initialFocusEl: () => inputEl ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  }));
  const api = $derived(dialog.connect(service, normalizeProps));
  $effect(() => (inputEl ? focusPaletteField(inputEl, () => opener) : undefined));

  function choose(id: string) {
    onSelect?.(id);
    onOpenChange?.(false);
  }

  function reveal(command?: CommandPaletteItem) {
    if (virtual) revealCommandLine(scroller, lines, command);
    else revealCommand(listId, command?.id);
  }

  function onKeyDown(event: KeyboardEvent) {
    const action = commandPaletteKey(event, filtered, clampedActive);
    if (!action) return;
    event.preventDefault();
    if (action.type === "choose") {
      choose(action.id);
      return;
    }
    activeIndex = action.index;
    reveal(filtered[action.index]);
    // The field names the highlighted command to assistive technology.
    inputEl?.focus();
  }
</script>

{#if api.open}
  <Portal>
    <div {...rootAttributes(rest)} class={classes(rootPart("CommandPalette"), className)} {style}>
      <div {...api.getBackdropProps()} class={COMMAND_PALETTE_PARTS.backdrop}></div>
      <div {...api.getPositionerProps()} class={COMMAND_PALETTE_PARTS.positioner}>
        <div
          {...api.getContentProps()}
          bind:this={surface}
          onkeydown={onKeyDown}
          class={COMMAND_PALETTE_PARTS.surface}
        >
          <div class={COMMAND_PALETTE_PARTS.search}>
            <Icon icon={search} size="sm" />
            <input
              bind:this={inputEl}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
              aria-label={label}
              class={COMMAND_PALETTE_PARTS.input}
              {placeholder}
              value={query}
              oninput={(event) => {
                query = event.currentTarget.value;
                tellQuery(query, onQueryChange);
                activeIndex = 0;
                reveal();
              }}
            />
          </div>
          <div
            bind:this={list}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-busy={loading || undefined}
            data-virtual={virtual ? "" : undefined}
            style:--acme-rows-before={rows.style?.["--acme-rows-before"]}
            style:--acme-rows-after={rows.style?.["--acme-rows-after"]}
            class={COMMAND_PALETTE_PARTS.list}
          >
            {#if filtered.length === 0}
              <div class={COMMAND_PALETTE_PARTS.empty}>{emptyText}</div>
            {:else}
              {#each groups as group (group.label ?? "__ungrouped")}
                <div
                  role={group.label ? "group" : undefined}
                  aria-label={group.label}
                  class={COMMAND_PALETTE_PARTS.group}
                >
                  {#if group.named}
                    <div data-row="heading" class={COMMAND_PALETTE_PARTS.groupLabel}>
                      {group.label}
                    </div>
                  {/if}
                  {#each group.items as item (item.id)}
                    {@const flatIndex = indexByItem.get(item) ?? -1}
                    {@const isActive = flatIndex === clampedActive}
                    <!-- No tab stop: the arrow keys reach it, from the field. -->
                    <button
                      id={`${listId}-${item.id}`}
                      type="button"
                      role="option"
                      tabindex={-1}
                      aria-selected={isActive}
                      aria-disabled={item.disabled || undefined}
                      aria-setsize={virtual ? filtered.length : undefined}
                      aria-posinset={virtual ? flatIndex + 1 : undefined}
                      data-row={item.description ? "described" : undefined}
                      data-active={isActive ? "true" : undefined}
                      class={COMMAND_PALETTE_PARTS.item}
                      onmousemove={(event) => {
                        if (!item.disabled && pointerMoved(event)) activeIndex = flatIndex;
                      }}
                      onclick={() => {
                        if (!item.disabled) choose(item.id);
                      }}
                    >
                      <span class={COMMAND_PALETTE_PARTS.itemText}>
                        <span class={COMMAND_PALETTE_PARTS.itemLabel}>{item.label}</span>
                        {#if item.description}
                          <span class={COMMAND_PALETTE_PARTS.itemDescription}>
                            {item.description}
                          </span>
                        {/if}
                      </span>
                      {#if item.shortcut}
                        <Kbd label={item.shortcut} />
                      {/if}
                    </button>
                  {/each}
                </div>
              {/each}
            {/if}
          </div>
        </div>
      </div>
    </div>
  </Portal>
{/if}
