<script module lang="ts">
  import type { DiffViewBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { DiffLine, DiffLineType, DiffSplitRow, DiffViewLayout } from "@acme/ui-core";

  export type DiffViewProps = DiffViewBaseProps & RootProps;
</script>

<script lang="ts">
  import {
    DIFF_VIEW_PARTS,
    classes,
    diffLinePrefix,
    diffLineType,
    diffStats,
    keepScrollInReach,
    rootAttributes,
    rootPart,
    splitDiffRows,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  let {
    label,
    lines,
    filename,
    layout: ownLayout,
    showLineNumbers = true,
    class: className,
    style,
    ...rest
  }: DiffViewProps = $props();

  const defaults = useDefaults("DiffView");
  const layout = $derived(ownLayout ?? defaults().layout ?? "unified");
  const stats = $derived(diffStats(lines));
  const splitRows = $derived(layout === "split" ? splitDiffRows(lines) : []);
  let body = $state<HTMLDivElement>();
  $effect(() => (body ? keepScrollInReach(body, body.parentElement) : undefined));
</script>

<div
  {...rootAttributes(rest)}
  role="region"
  aria-label={label}
  class={classes(rootPart("DiffView"), className)}
  {style}
  data-layout={layout}
>
  {#if filename || stats.added > 0 || stats.removed > 0}
    <div class={DIFF_VIEW_PARTS.header}>
      <span class={DIFF_VIEW_PARTS.filename}>{filename ?? label}</span>
      <span class={DIFF_VIEW_PARTS.stats}>
        <span class={DIFF_VIEW_PARTS.addedStat}>+{stats.added}</span>
        <span class={DIFF_VIEW_PARTS.removedStat}>-{stats.removed}</span>
      </span>
    </div>
  {/if}
  <div bind:this={body} class={DIFF_VIEW_PARTS.body}>
    {#if layout === "unified"}
      {#each lines as line, index (index)}
        <div class={DIFF_VIEW_PARTS.line} data-type={diffLineType(line.type)}>
          {#if showLineNumbers}
            <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">{line.oldLine ?? ""}</span>
            <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">{line.newLine ?? ""}</span>
          {/if}
          <span class={DIFF_VIEW_PARTS.prefix}>{diffLinePrefix(line.type)}</span>
          <span class={DIFF_VIEW_PARTS.content}>{line.content}</span>
        </div>
      {/each}
    {:else}
      {#each splitRows as row, index (index)}
        <div class={DIFF_VIEW_PARTS.splitRow}>
          <div class={DIFF_VIEW_PARTS.splitCell} data-type={row.left?.type ?? "empty"}>
            {#if showLineNumbers}
              <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                {row.left?.oldLine ?? ""}
              </span>
            {/if}
            <span class={DIFF_VIEW_PARTS.prefix}>
              {row.left ? diffLinePrefix(row.left.type) : " "}
            </span>
            <span class={DIFF_VIEW_PARTS.content}>{row.left?.content ?? ""}</span>
          </div>
          <div class={DIFF_VIEW_PARTS.splitCell} data-type={row.right?.type ?? "empty"}>
            {#if showLineNumbers}
              <span class={DIFF_VIEW_PARTS.gutter} aria-hidden="true">
                {row.right?.newLine ?? ""}
              </span>
            {/if}
            <span class={DIFF_VIEW_PARTS.prefix}>
              {row.right ? diffLinePrefix(row.right.type) : " "}
            </span>
            <span class={DIFF_VIEW_PARTS.content}>{row.right?.content ?? ""}</span>
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>
