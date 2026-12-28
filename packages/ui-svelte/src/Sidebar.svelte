<!--
  @component
  The top-level places of an app used with a pointer: the counterpart of TabBar on touch. Each row
  is a compact list row; the current one is selected, its title heavier and its icon filled, so
  the place does not depend on the tint alone.

  It is navigation named by `label`, and the current row says it is the current page. Collapsed,
  the rows keep their names, and show them in a Tooltip under a pointer and on keyboard focus.
-->
<script module lang="ts">
  import type { SidebarBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { SidebarItem, SidebarSection } from "@acme/ui-core";

  export type SidebarProps<Value extends string = string> = SidebarBaseProps<Value> &
    RootProps & {
      onChange: (value: Value) => void;
      /** At the top, such as the app's name. It has to fit the rail itself while collapsed. */
      header?: Snippet;
      /** At the bottom, such as an account row. It has to fit the rail itself while collapsed. */
      footer?: Snippet;
    };
</script>

<script lang="ts" generics="Value extends string = string">
  import {
    classes,
    createRowScroller,
    flattenSidebarSections,
    rootAttributes,
    rootPart,
    SIDEBAR_PARTS,
    sidebarClass,
    sidebarCount,
    sidebarIconClass,
    sidebarItemCount,
    sidebarSectionClass,
    sidebarTitleClass,
    tooltipEndSide,
    VIRTUAL_ROWS_FROM,
  } from "@acme/ui-core";
  import { createDirection } from "./direction.svelte.ts";
  import Icon from "./Icon.svelte";
  import PlaceRow from "./PlaceRow.svelte";
  import SidebarRailButton from "./SidebarRailButton.svelte";
  import TooltipOverlay from "./TooltipOverlay.svelte";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  let {
    sections,
    value,
    label,
    collapsed = false,
    onChange,
    header,
    footer,
    class: className,
    style,
    ...rest
  }: SidebarProps<Value> = $props();

  const id = $props.id();
  const virtual = $derived(sidebarItemCount(sections) >= VIRTUAL_ROWS_FROM);
  const flatEntries = $derived(virtual ? flattenSidebarSections(sections, collapsed) : []);
  const scroller = createRowScroller({ rowHeight: 36 });
  let places = $state<HTMLDivElement>();
  const direction = createDirection();
  const drawn = createVirtualRows(
    scroller,
    () => virtual,
    () => flatEntries,
    () => true,
    () => places,
    "[data-sidebar-entry]",
  );
</script>

<nav
  {...rootAttributes(rest)}
  aria-label={label}
  class={classes(rootPart("Sidebar"), sidebarClass(collapsed), className)}
  {style}
>
  {#if header}
    <div class={SIDEBAR_PARTS.edge}>{@render header()}</div>
  {/if}
  <!-- The places scroll when there are more than fit; the header and footer stay. -->
  <div bind:this={places} {@attach direction.track} class={SIDEBAR_PARTS.places}>
    {#if virtual}
      <div
        class={SIDEBAR_PARTS.list}
        style={`padding-top:${drawn.before}px;padding-bottom:${drawn.after}px`}
      >
        {#each drawn.items as entry (entry.key)}
          {#if entry.kind === "title"}
            <p class={sidebarTitleClass(collapsed)}>{entry.title}</p>
          {:else if entry.kind === "rule"}
            <div aria-hidden="true" class={SIDEBAR_PARTS.rule}></div>
          {:else}
            {@const item = entry.item}
            {@const selected = item.value === value}
            <div data-sidebar-entry="" class={SIDEBAR_PARTS.item}>
              {#if collapsed}
                <TooltipOverlay
                  variant="standard"
                  label={item.label}
                  placement={() => tooltipEndSide(direction.current)}
                >
                  <SidebarRailButton
                    label={item.label}
                    icon={item.icon}
                    {selected}
                    onPress={() => onChange(item.value)}
                  />
                </TooltipOverlay>
              {:else}
                {@const count = sidebarCount(item.count)}
                <PlaceRow
                  compact
                  current="page"
                  {selected}
                  onPress={() => onChange(item.value)}
                  title={item.label}
                >
                  {#snippet leading()}
                    <Icon
                      icon={item.icon}
                      size="md"
                      filled={selected}
                      class={sidebarIconClass(selected)}
                    />
                  {/snippet}
                  {#snippet trailing()}
                    {#if count}
                      <span class={SIDEBAR_PARTS.count}>{count}</span>
                    {/if}
                  {/snippet}
                </PlaceRow>
              {/if}
            </div>
          {/if}
        {/each}
      </div>
    {:else}
      {#each sections as section, index (index)}
        <!-- A section has nothing but its position to tell it apart: titles are optional. -->
        {@const title = `${id}-${index}`}
        <div class={sidebarSectionClass(index, collapsed)}>
          {#if section.title}
            <p id={title} class={sidebarTitleClass(collapsed)}>{section.title}</p>
          {/if}
          {#if collapsed && index > 0}
            <div aria-hidden="true" class={SIDEBAR_PARTS.rule}></div>
          {/if}
          <ul aria-labelledby={section.title ? title : undefined} class={SIDEBAR_PARTS.list}>
            {#each section.items as item (item.value)}
              {@const selected = item.value === value}
              <li class={SIDEBAR_PARTS.item}>
                {#if collapsed}
                  <TooltipOverlay
                    variant="standard"
                    label={item.label}
                    placement={() => tooltipEndSide(direction.current)}
                  >
                    <SidebarRailButton
                      label={item.label}
                      icon={item.icon}
                      {selected}
                      onPress={() => onChange(item.value)}
                    />
                  </TooltipOverlay>
                {:else}
                  {@const count = sidebarCount(item.count)}
                  <PlaceRow
                    compact
                    current="page"
                    {selected}
                    onPress={() => onChange(item.value)}
                    title={item.label}
                  >
                    {#snippet leading()}
                      <Icon
                        icon={item.icon}
                        size="md"
                        filled={selected}
                        class={sidebarIconClass(selected)}
                      />
                    {/snippet}
                    {#snippet trailing()}
                      {#if count}
                        <span class={SIDEBAR_PARTS.count}>{count}</span>
                      {/if}
                    {/snippet}
                  </PlaceRow>
                {/if}
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    {/if}
  </div>
  {#if footer}
    <div class={SIDEBAR_PARTS.edge}>{@render footer()}</div>
  {/if}
</nav>
