<script module lang="ts">
  import type { RatingBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type { RatingSize } from "@acme/ui-core";
  export type RatingProps = RatingBaseProps & RootProps & { onChange?: (value: number) => void };
</script>

<script lang="ts">
  import { star } from "@acme/tokens/icons";
  import {
    classes,
    ratingAtClick,
    ratingAtPointer,
    ratingFocusIndex,
    ratingItems,
    ratingKeyNext,
    ratingMax,
    ratingStarState,
    ratingValue,
    rootAttributes,
  } from "@acme/ui-core";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";

  let {
    label,
    defaultValue,
    max: givenMax,
    allowHalf = false,
    size: givenSize,
    readOnly = false,
    disabled = false,
    name,
    onChange,
    class: className,
    style,
    ...rest
  }: RatingProps = $props();

  const labelId = $props.id();
  const defaults = useDefaults("Rating");
  const size = $derived(givenSize ?? defaults().size ?? "md");
  const max = $derived(ratingMax(givenMax));
  const control = controllable<number, number>(
    () => rest,
    "value",
    () => ratingValue(rest.value, max, allowHalf),
    () => ratingValue(defaultValue, max, allowHalf),
    () => onChange,
  );
  let root = $state<HTMLDivElement>();
  let group = $state<HTMLDivElement>();
  followFormReset(() => root, control);
  const value = $derived(ratingValue(control.current, max, allowHalf));
  let hovered = $state<number | null>(null);
  const items = $derived(ratingItems(max));
</script>

<div bind:this={root} {...rootAttributes(rest)} class={classes("acme-rating", className)} {style}>
  <!-- svelte-ignore a11y_label_has_associated_control -->
  <label id={labelId}>{label}</label>
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    bind:this={group}
    role="radiogroup"
    aria-labelledby={labelId}
    aria-readonly={readOnly ? "true" : undefined}
    aria-disabled={disabled ? "true" : undefined}
    class="acme-rating__control"
    onpointerleave={() => {
      hovered = null;
    }}
  >
    {#each items as index (index)}
      {@const state = ratingStarState(index, value, hovered, max, { readOnly, disabled })}
      <button
        type="button"
        role="radio"
        aria-checked={state.checked}
        aria-label={state.label}
        {disabled}
        tabindex={state.tabIndex}
        data-highlighted={state.highlighted ? "" : undefined}
        data-half={state.half ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
        class="acme-rating__item"
        onpointermove={(e) => {
          if (!readOnly && !disabled) hovered = ratingAtPointer(e, index, allowHalf);
        }}
        onclick={(e) => {
          if (!readOnly && !disabled) control.set(ratingAtClick(e, index, allowHalf));
        }}
        onkeydown={(e) => {
          if (readOnly || disabled || e.altKey || e.ctrlKey || e.metaKey) return;
          const rtl = group !== undefined && getComputedStyle(group).direction === "rtl";
          const next = ratingKeyNext(value, e.key, max, allowHalf, rtl);
          if (next === undefined) return;
          e.preventDefault();
          control.set(next);
          const target =
            group?.querySelectorAll<HTMLButtonElement>(".acme-rating__item")[
              ratingFocusIndex(next, max) - 1
            ];
          target?.focus();
        }}
        ><Icon icon={star} {size} /><span class="acme-rating__fill"
          ><Icon icon={star} {size} filled /></span
        ></button
      >
    {/each}
  </div>
  {#if name}
    <input type="hidden" {name} value={String(value)} {disabled} />
  {/if}
</div>
