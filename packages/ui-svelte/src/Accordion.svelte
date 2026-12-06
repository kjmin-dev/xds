<!--
  @component
  Items whose bodies open and close under their titles, separated by hairlines. The chevron turns
  over when an item is open, so the state does not depend on color. Opening and closing animate
  the height, and do not for people who ask for less motion.

  Each title is a heading holding a button that says whether its body is expanded and which body
  it controls. A closed body is hidden, but the browser's find in page still opens it.
-->
<script module lang="ts">
  import type { AccordionBaseProps, AccordionItemBase } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type AccordionItem<Value extends string = string> = AccordionItemBase<Value> & {
    /** The body, shown under the title while the item is open: text, or a snippet. */
    content: string | Snippet;
  };

  export type AccordionProps<Value extends string = string> = AccordionBaseProps<Value> &
    RootProps & {
      items: readonly AccordionItem<Value>[];
      onChange: (expanded: Value[]) => void;
    };
</script>

<script lang="ts" generics="Value extends string = string">
  import { chevronDown } from "@acme/tokens/icons";
  import {
    ACCORDION_PARTS,
    classes,
    moveRovingFocus,
    rootAttributes,
    toggleAccordionValue,
  } from "@acme/ui-core";
  import AccordionPanel from "./AccordionPanel.svelte";
  import Icon from "./Icon.svelte";

  let {
    items,
    expanded,
    multiple = false,
    onChange,
    class: className,
    style,
    ...rest
  }: AccordionProps<Value> = $props();

  const id = $props.id();
  let root = $state<HTMLDivElement>();
</script>

<div
  bind:this={root}
  {...rootAttributes(rest)}
  class={classes("acme-accordion", className)}
  {style}
>
  {#each items as item (item.value)}
    {@const open = expanded.includes(item.value)}
    {@const state = open ? "open" : "closed"}
    {@const triggerId = `${id}-trigger-${item.value}`}
    {@const panelId = `${id}-panel-${item.value}`}
    <div data-state={state} class="acme-accordion__item">
      <h3 data-state={state} class="acme-accordion__heading">
        <button
          id={triggerId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          data-state={state}
          class="acme-accordion__trigger group"
          onclick={() => onChange(toggleAccordionValue(expanded, item.value, multiple))}
          onkeydown={(event) => {
            if (
              moveRovingFocus(root, ".acme-accordion__trigger", event.currentTarget, event, {
                orientation: "vertical",
              })
            ) {
              event.preventDefault();
            }
          }}
        >
          <span class={ACCORDION_PARTS.text}>
            <span class={ACCORDION_PARTS.title}>{item.title}</span>
            {#if item.description}
              <span class={ACCORDION_PARTS.description}>{item.description}</span>
            {/if}
          </span>
          <Icon icon={chevronDown} size="sm" class={ACCORDION_PARTS.chevron} />
        </button>
      </h3>
      <AccordionPanel
        id={panelId}
        labelledBy={triggerId}
        {open}
        onFind={() => {
          if (!open) onChange(toggleAccordionValue(expanded, item.value, multiple));
        }}
      >
        {#if typeof item.content === "string"}{item.content}{:else}{@render item.content()}{/if}
      </AccordionPanel>
    </div>
  {/each}
</div>
