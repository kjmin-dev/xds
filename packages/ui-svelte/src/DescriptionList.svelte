<script module lang="ts">
  import type { DescriptionListBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { DescriptionItem, DescriptionListLayout } from "@acme/ui-core";

  export type DescriptionListProps = DescriptionListBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    classes,
    DESCRIPTION_LIST_PARTS,
    descriptionListClass,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";

  let {
    items,
    layout = "stacked",
    columns,
    class: className,
    style,
    ...rest
  }: DescriptionListProps = $props();
</script>

<dl
  {...rootAttributes(rest)}
  class={classes(rootPart("DescriptionList"), descriptionListClass({ layout, columns }), className)}
  {style}
>
  {#each items as item, index (item.id ?? `${item.term}-${index}`)}
    <div class={DESCRIPTION_LIST_PARTS.item}>
      <dt class={DESCRIPTION_LIST_PARTS.term}>{item.term}</dt>
      <dd class={DESCRIPTION_LIST_PARTS.description}>{item.description}</dd>
    </div>
  {/each}
</dl>
