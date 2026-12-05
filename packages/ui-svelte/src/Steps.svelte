<script module lang="ts">
  import type { StepsBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type { StepItem, StepsLayout } from "@acme/ui-core";
  export type StepsProps = StepsBaseProps & RootProps & { onChange?: (value: string) => void };
</script>

<script lang="ts">
  import { classes, rootAttributes, stepDescribedBy, stepsMachineProps } from "@acme/ui-core";
  import * as steps from "@zag-js/steps";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  let { onChange, class: className, style, ...rest }: StepsProps = $props();
  const defaults = useDefaults("Steps");
  const labels = useLabels();
  const layout = $derived(rest.layout ?? defaults().layout ?? "horizontal");
  const id = $props.id();
  const service = useMachine(steps.machine, () => ({
    ...stepsMachineProps(rest, layout),
    id,
    onValueChange: (details) => {
      if (details.value !== null && details.value !== steps.COMPLETE) onChange?.(details.value);
    },
  }));
  const api = $derived(steps.connect(service, normalizeProps));
</script>

<ol
  {...rootAttributes(rest)}
  aria-label={rest.label}
  class={classes("acme-steps", className)}
  {style}
  data-layout={layout}
>
  {#each rest.steps as item, index (item.value)}<li
      class="acme-steps__item"
      aria-current={rest.value === item.value ? "step" : undefined}
      data-current={rest.value === item.value || undefined}
      data-completed={item.completed || undefined}
      data-invalid={item.error !== undefined || undefined}
    >
      <span class="acme-steps__indicator" aria-hidden="true"
        >{#if item.completed && item.error === undefined}<Icon
            name="check"
            size="sm"
          />{:else}{item.error !== undefined ? "!" : index + 1}{/if}</span
      >
      <div class="acme-steps__words">
        {#if onChange}<!-- svelte-ignore a11y_role_supports_aria_props_implicit --><button
            type="button"
            class="acme-steps__trigger"
            disabled={item.disabled}
            aria-describedby={stepDescribedBy(id, index, item)}
            aria-invalid={item.error !== undefined ? "true" : undefined}
            onclick={() => api.setValue(item.value)}>{item.label}</button
          >{:else}<span class="acme-steps__label">{item.label}</span>{/if}
        {#if item.completed}<span id={`${id}-${index}-status`} class="acme-steps__status"
            >{rest.completedLabel ?? labels().stepCompleted}</span
          >{/if}
        {#if item.description}<span
            id={`${id}-${index}-description`}
            class="acme-steps__description">{item.description}</span
          >{/if}
        {#if item.error !== undefined}<span id={`${id}-${index}-error`} class="acme-steps__error"
            >{item.error}</span
          >{/if}
      </div>
    </li>{/each}
</ol>
