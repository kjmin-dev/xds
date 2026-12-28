<!--
  @component
  Turns a setting on or off, and takes effect at once. For a choice that is applied later, with a
  form, use a Checkbox.

  It is a native checkbox with the switch role, so the keyboard, forms and screen readers treat
  it as one. The input is hidden and the track is drawn beside it. Without `checked` it keeps its
  own state, from `defaultChecked`, and a reset of its form puts that back.

  `focus()`, `blur()` and `element()` on the instance reach the native checkbox.
-->
<script module lang="ts">
  import {
    classes,
    rootAttributes,
    rootPart,
    type SwitchBaseProps,
    switchClass,
    switchLabelClass,
    switchThumbClass,
    switchTrackClass,
  } from "@acme/ui-core";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export type SwitchProps = SwitchBaseProps &
    RootProps & {
      onChange?: (checked: boolean) => void;
      onFocus?: FocusEventHandler<HTMLInputElement>;
      onBlur?: FocusEventHandler<HTMLInputElement>;
    };
</script>

<script lang="ts">
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { keepChecked } from "./controlled.ts";

  // `checked` stays in the rest, where whether it is given at all can be asked.
  let {
    defaultChecked = false,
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
  }: SwitchProps = $props();

  const control = controllable(
    () => rest,
    "checked",
    () => rest.checked ?? false,
    () => defaultChecked,
    () => onChange,
  );
  let input = $state<HTMLInputElement>();
  followFormReset(() => input, control);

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
  class={classes(rootPart("Switch"), switchClass, className)}
  {style}
>
  <input
    bind:this={input}
    type="checkbox"
    role="switch"
    aria-checked={control.current ? "true" : "false"}
    aria-label={ariaLabel}
    class="peer sr-only"
    checked={control.current}
    defaultChecked={control.controlled ? control.current : defaultChecked}
    {name}
    {disabled}
    onchange={(event) => {
      control.set(event.currentTarget.checked);
      keepChecked(event.currentTarget, () => control.current);
    }}
    onfocus={onFocus}
    onblur={onBlur}
  />
  <span class={switchTrackClass}><span class={switchThumbClass}></span></span>
  {#if label}
    <span class={switchLabelClass}>{label}</span>
  {/if}
</label>
