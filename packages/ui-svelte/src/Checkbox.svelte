<!--
  @component
  A choice that is applied later, with the form it belongs to. A native checkbox: the input is
  hidden and the box is drawn beside it. Without `checked` it keeps its own state, from
  `defaultChecked`, and a reset of its form puts that back. With `indeterminate` it shows a dash
  and is reported as mixed.

  `focus()`, `blur()` and `element()` on the instance reach the native checkbox.
-->
<script module lang="ts">
  import type { CheckboxBaseProps } from "@acme/ui-core";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export type CheckboxProps = CheckboxBaseProps &
    RootProps & {
      onChange?: (checked: boolean) => void;
      onFocus?: FocusEventHandler<HTMLInputElement>;
      onBlur?: FocusEventHandler<HTMLInputElement>;
    };
</script>

<script lang="ts">
  import {
    checkboxBoxClass,
    checkboxClass,
    checkboxLabelClass,
    checkboxMark,
    checkboxMarkClass,
    classes,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { keepChecked } from "./controlled.ts";

  // `checked` stays in the rest, where whether it is given at all can be asked.
  let {
    defaultChecked = false,
    indeterminate = false,
    label,
    "aria-label": ariaLabel,
    name,
    disabled,
    onChange,
    onFocus,
    onBlur,
    class: className,
    style,
    ...rest
  }: CheckboxProps = $props();

  const control = controllable(
    () => rest,
    "checked",
    () => rest.checked ?? false,
    () => defaultChecked,
    () => onChange,
  );
  let input = $state<HTMLInputElement>();
  followFormReset(() => input, control);
  // A property of the native input, with no attribute: it is what reports the box as mixed.
  $effect(() => {
    if (input) input.indeterminate = indeterminate;
  });

  /** Moves the focus to the native checkbox. */
  export function focus(options?: FocusOptions) {
    input?.focus(options);
  }

  /** Takes the focus from the native checkbox. */
  export function blur() {
    input?.blur();
  }

  /** The native checkbox, once it is on the page. */
  export function element(): HTMLInputElement | undefined {
    return input;
  }
</script>

<label
  {...rootAttributes(rest)}
  class={classes(rootPart("Checkbox"), checkboxClass, className)}
  {style}
>
  <input
    bind:this={input}
    type="checkbox"
    aria-label={ariaLabel}
    class="peer sr-only"
    checked={control.current}
    defaultChecked={control.controlled ? control.current : defaultChecked}
    {disabled}
    name={name || undefined}
    onchange={(event) => {
      // A press clears it on the input; it stays until the app clears it.
      event.currentTarget.indeterminate = indeterminate;
      control.set(event.currentTarget.checked);
      keepChecked(event.currentTarget, () => control.current);
    }}
    onfocus={onFocus}
    onblur={onBlur}
  />
  <span class={checkboxBoxClass}>
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" class={checkboxMarkClass}>
      <path
        d={checkboxMark(indeterminate)}
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </span>
  {#if label}
    <span class={checkboxLabelClass}>{label}</span>
  {/if}
</label>
