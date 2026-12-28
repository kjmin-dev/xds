<script module lang="ts">
  import type { SplitterBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";
  export type { SplitterPanel } from "@acme/ui-core";
  export type SplitterProps = SplitterBaseProps<Snippet | string> &
    RootProps & { onSizesChange?: (sizes: number[]) => void };
</script>

<script lang="ts">
  import { classes, rootAttributes, splitterOptions } from "@acme/ui-core";
  import * as splitter from "@zag-js/splitter";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { createDirection } from "./direction.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  let props: SplitterProps = $props();
  const labels = useLabels();
  const id = $props.id();
  const direction = createDirection();
  const service = useMachine(splitter.machine, () => ({
    id,
    ...splitterOptions(props),
    dir: direction.current,
    onResize: (d: splitter.ResizeDetails) => props.onSizesChange?.(d.size),
  }));
  const api = $derived(splitter.connect(service, normalizeProps));
</script>

<div
  {@attach direction.track}
  {...mergeProps(api.getRootProps(), rootAttributes(props), { style: props.style })}
  role="group"
  aria-label={props.label}
  class={classes("acme-splitter", props.class)}
>
  {#each props.panels as panel, i (panel.id)}
    {@const after = props.panels[i + 1]}
    <div {...api.getPanelProps({ id: encodeURIComponent(panel.id) })} class="acme-splitter__panel">
      {#if typeof panel.children === "function"}{@render panel.children()}{:else}{panel.children}{/if}
    </div>
    {#if after}<div
        {...api.getResizeTriggerProps({
          id: `${encodeURIComponent(panel.id)}:${encodeURIComponent(after.id)}`,
        })}
        aria-label={labels().resizePane}
        class="acme-splitter__handle"
      ></div>{/if}
  {/each}
</div>
