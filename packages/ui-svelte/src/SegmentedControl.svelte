<!--
  @component
  A choice between a few views or modes, all visible at once. The selected segment is outlined as
  well as filled, so the choice does not depend on telling two greys apart.

  It is a group of native radio buttons, so the arrow keys move between segments. Without
  `value` it keeps its own choice, from `defaultValue` or else the first segment.
-->
<script module lang="ts">
  import type { SegmentedControlBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type SegmentedControlProps<Value extends string> = SegmentedControlBaseProps<Value> &
    RootProps & {
      onChange?: (value: Value) => void;
    };
</script>

<script lang="ts" generics="Value extends string">
  import {
    classes,
    rootAttributes,
    rootPart,
    segmentedControlClass,
    segmentedControlOptionClass,
    segmentedControlSegmentClass,
  } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import { keepChecked } from "./controlled.ts";

  // `value` stays in the rest, where whether it is given at all can be asked.
  let {
    options,
    defaultValue,
    "aria-label": ariaLabel,
    fullWidth,
    onChange,
    class: className,
    style,
    ...rest
  }: SegmentedControlProps<Value> = $props();

  const control = controllable<Value | undefined, Value>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue ?? options[0]?.value,
    () => onChange,
  );

  const name = $props.id();
  let group = $state<HTMLDivElement>();
</script>

<div
  {...rootAttributes(rest)}
  bind:this={group}
  aria-label={ariaLabel}
  aria-orientation="horizontal"
  role="radiogroup"
  class={classes(rootPart("SegmentedControl"), segmentedControlClass(fullWidth), className)}
  {style}
>
  {#each options as option (option.value)}
    <label class={segmentedControlOptionClass(fullWidth)}>
      <input
        type="radio"
        {name}
        form=""
        value={option.value}
        class="peer sr-only"
        checked={option.value === control.current}
        defaultChecked={option.value === control.current}
        onchange={() => {
          control.set(option.value);
          // The browser moved the dot already; where the owner kept the old value, it goes
          // back, on every radio of the group.
          for (const input of group?.querySelectorAll("input") ?? []) {
            keepChecked(input, () => input.value === control.current);
          }
        }}
      />
      <span class={segmentedControlSegmentClass}>{option.label}</span>
    </label>
  {/each}
</div>
