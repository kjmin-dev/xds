<!--
  @component
  Where the current view sits in the app: the places above it, each a link, then the view
  itself. A navigation landmark; the current place is marked as the page.
-->
<script module lang="ts">
  import type { BreadcrumbBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { BreadcrumbItem } from "@acme/ui-core";
  export type BreadcrumbProps = BreadcrumbBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    BREADCRUMB_PARTS,
    BREADCRUMB_SEPARATOR,
    classes,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Link from "./Link.svelte";

  let { items, label, class: className, style, ...rest }: BreadcrumbProps = $props();
  const labels = useLabels();
</script>

<nav
  {...rootAttributes(rest)}
  aria-label={label ?? labels().breadcrumb}
  class={classes(rootPart("Breadcrumb"), className)}
  {style}
>
  <ol class={BREADCRUMB_PARTS.list}>
    <!-- Two places of a trail can share a label, so a place is known by where it is. -->
    {#each items as item, index (index)}
      <li class={BREADCRUMB_PARTS.item}>
        {#if index === items.length - 1}
          <span aria-current="page" class={BREADCRUMB_PARTS.current}>{item.label}</span>
        {:else}
          <Link href={item.href} onPress={item.onPress}>{item.label}</Link>
          <Icon
            icon={BREADCRUMB_SEPARATOR.icon}
            size={BREADCRUMB_SEPARATOR.size}
            class={BREADCRUMB_PARTS.separator}
          />
        {/if}
      </li>
    {/each}
  </ol>
</nav>
