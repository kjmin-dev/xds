<script module lang="ts">
  import type { CommandPaletteBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { CommandPaletteItem } from "@acme/ui-core";

  export type CommandPaletteProps = CommandPaletteBaseProps &
    RootProps & {
      onOpenChange?: (open: boolean) => void;
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { search } from "@acme/tokens/icons";
  import {
    COMMAND_PALETTE_PARTS,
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
  import { tick, untrack } from "svelte";
  import Icon from "./Icon.svelte";
  import Kbd from "./Kbd.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";

  let {
    open,
    label,
    commands,
    placeholder,
    empty,
    shortcut = true,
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
  let activeIndex = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);

  const emptyText = $derived(empty ?? labels().noMatches);
  const filtered = $derived(open ? filterCommands(commands, query) : []);
  const groups = $derived(open ? groupCommands(filtered) : []);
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
  $effect(() => {
    if (!isOpen) return;
    query = "";
    activeIndex = firstEnabledCommandIndex(untrack(() => commands));
    void tick().then(() => inputEl?.focus());
  });

  function choose(id: string) {
    onSelect?.(id);
    onOpenChange?.(false);
  }

  function onInputKeyDown(event: KeyboardEvent) {
    if (isCompositionKey(event)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange?.(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      activeIndex = nextEnabledCommandIndex(filtered, clampedActive, 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      activeIndex = nextEnabledCommandIndex(filtered, clampedActive, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      activeIndex = firstEnabledCommandIndex(filtered);
    } else if (event.key === "End") {
      event.preventDefault();
      activeIndex = lastEnabledCommandIndex(filtered);
    } else if (event.key === "Enter" && clampedActive >= 0) {
      const target = filtered[clampedActive];
      if (target && !target.disabled) {
        event.preventDefault();
        choose(target.id);
      }
    }
  }
</script>

{#if open}
  <Portal>
    <div {...rootAttributes(rest)} class={classes(rootPart("CommandPalette"), className)} {style}>
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div
        class={COMMAND_PALETTE_PARTS.backdrop}
        aria-hidden="true"
        onclick={() => onOpenChange?.(false)}
      ></div>
      <div class={COMMAND_PALETTE_PARTS.positioner}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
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
                activeIndex = 0;
              }}
              onkeydown={onInputKeyDown}
            />
          </div>
          <div id={listId} role="listbox" aria-label={label} class={COMMAND_PALETTE_PARTS.list}>
            {#if filtered.length === 0}
              <div class={COMMAND_PALETTE_PARTS.empty}>{emptyText}</div>
            {:else}
              {#each groups as group (group.label ?? "__ungrouped")}
                <div
                  role={group.label ? "group" : undefined}
                  aria-label={group.label}
                  class={COMMAND_PALETTE_PARTS.group}
                >
                  {#if group.label}
                    <div class={COMMAND_PALETTE_PARTS.groupLabel}>{group.label}</div>
                  {/if}
                  {#each group.items as item (item.id)}
                    {@const flatIndex = indexByItem.get(item) ?? -1}
                    {@const isActive = flatIndex === clampedActive}
                    <button
                      id={`${listId}-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      aria-disabled={item.disabled || undefined}
                      data-active={isActive ? "true" : undefined}
                      class={COMMAND_PALETTE_PARTS.item}
                      onmouseenter={() => {
                        if (!item.disabled) activeIndex = flatIndex;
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
