<!--
  @component
  Switches between views inside one screen. For two to four short modes a SegmentedControl is
  lighter; tabs are for more items, longer labels, or a row that may have to scroll.

  The selected tab is underlined as well as darker, so the choice does not depend on color. This
  is only the row: the app shows the view that matches `value`. The arrow keys move between tabs.
  Without `value` the tabs keep their own, from `defaultValue` or else the first.
-->
<script module lang="ts">
  import type { TabsBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type TabsProps<Value extends string> = TabsBaseProps<Value> &
    RootProps & {
      onChange?: (value: Value) => void;
    };
</script>

<script lang="ts" generics="Value extends string">
  import {
    classes,
    moveRovingFocus,
    observeTabIndicator,
    rootAttributes,
    TAB_SELECTOR,
    type TabIndicatorObserver,
    tabStopIndex,
    tabsClass,
  } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";

  // `value` stays in the rest, where whether it is given at all can be asked.
  let {
    items,
    defaultValue,
    label,
    fullWidth,
    onChange,
    class: className,
    style,
    ...rest
  }: TabsProps<Value> = $props();

  const control = controllable<Value | undefined, Value>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue ?? items[0]?.value,
    () => onChange,
  );

  let focused = $state<string | null>(null);
  let list = $state<HTMLDivElement>();
  let indicator = $state<HTMLDivElement>();
  let observer: TabIndicatorObserver | undefined;

  $effect(() => {
    if (!list || !indicator) return;
    observer = observeTabIndicator(list, indicator);
    return () => {
      observer?.disconnect();
      observer = undefined;
    };
  });

  $effect(() => {
    void control.current;
    void items;
    void fullWidth;
    observer?.sync(false);
  });
</script>

<div {...rootAttributes(rest)} class={classes(tabsClass(fullWidth), className)} {style}>
  <div
    bind:this={list}
    role="tablist"
    aria-label={label}
    aria-orientation="horizontal"
    class="acme-tabs__list"
    onfocusout={(event) => {
      if (!list?.contains(event.relatedTarget as Node | null)) focused = null;
    }}
  >
    {#each items as item (item.value)}
      {@const selected = item.value === control.current}
      <button
        type="button"
        role="tab"
        aria-selected={selected}
        data-value={item.value}
        tabindex={tabStopIndex(focused, item.value, selected ? 0 : -1)}
        class="acme-tabs__tab"
        onfocus={() => {
          focused = item.value;
        }}
        onclick={() => control.set(item.value)}
        onkeydown={(event) => {
          const target = moveRovingFocus(list, TAB_SELECTOR, event.currentTarget, event, {
            orientation: "horizontal",
            loop: true,
          });
          if (!target) return;
          event.preventDefault();
          const next = target.dataset.value as Value | undefined;
          if (next !== undefined) control.set(next);
        }}
        >{#if item.icon}<Icon icon={item.icon} size="sm" />{/if}{item.label}</button
      >
    {/each}
    <div bind:this={indicator} hidden aria-hidden="true" class="acme-tabs__indicator"></div>
  </div>
</div>
