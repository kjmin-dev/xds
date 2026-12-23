<script module lang="ts">
  import type { StatCardBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { StatDeltaTone } from "@acme/ui-core";

  export type StatCardProps = StatCardBaseProps & RootProps;
</script>

<script lang="ts">
  import { classes, nameLabel, rootAttributes, rootPart, STAT_CARD_PARTS } from "@acme/ui-core";
  import { useLabels } from "./labels.svelte.ts";
  import Sparkline from "./Sparkline.svelte";

  let {
    label,
    value,
    delta,
    deltaTone = "neutral",
    description,
    sparkline,
    class: className,
    style,
    ...rest
  }: StatCardProps = $props();

  const labels = useLabels();

  const sparkTone = $derived(
    deltaTone === "success" ? "success" : deltaTone === "danger" ? "danger" : "accent",
  );
</script>

<section
  {...rootAttributes(rest)}
  class={classes(rootPart("StatCard"), STAT_CARD_PARTS.root, className)}
  {style}
>
  <div class={STAT_CARD_PARTS.header}>
    <span class={STAT_CARD_PARTS.label}>{label}</span>
  </div>
  <div class={STAT_CARD_PARTS.body}>
    <div class={STAT_CARD_PARTS.valueRow}>
      <span class={STAT_CARD_PARTS.value}>{value}</span>
      {#if delta}
        <span class={`${STAT_CARD_PARTS.delta} ${STAT_CARD_PARTS.delta}--${deltaTone}`}>
          {delta}
        </span>
      {/if}
    </div>
    {#if sparkline && sparkline.length > 0}
      <Sparkline
        data={sparkline}
        label={nameLabel(labels().trend, label)}
        tone={sparkTone}
        class={STAT_CARD_PARTS.sparkline}
      />
    {/if}
  </div>
  {#if description}
    <p class={STAT_CARD_PARTS.description}>{description}</p>
  {/if}
</section>
