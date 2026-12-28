<!--
  @component
  A text field for a query: TextField's box as a pill, with a search icon in front and, while
  there is a value, a control that clears it. Escape clears too. A read-only field has neither.

  Use it to filter or search what is on the screen. For a value that is saved with a form, use a
  TextField, which has a visible label. Without `value` it keeps its own query, from
  `defaultValue`, and a reset of its form puts that back.

  `focus()`, `blur()` and `element()` on the instance reach the native input.
-->
<script module lang="ts">
  import type { SearchFieldBaseProps } from "@acme/ui-core";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export type SearchFieldProps = SearchFieldBaseProps &
    RootProps & {
      onChange?: (value: string) => void;
      /** Called with the query on Enter, or on the search key of a software keyboard. */
      onSubmit?: (value: string) => void;
      onFocus?: FocusEventHandler<HTMLInputElement>;
      onBlur?: FocusEventHandler<HTMLInputElement>;
    };
</script>

<script lang="ts">
  import { circleX, search } from "@acme/tokens/icons";
  import { classes, isCompositionKey, rootAttributes, rootPart } from "@acme/ui-core";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { keepValue } from "./controlled.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  // `value` stays in the rest, where whether it is given at all can be asked.
  let {
    defaultValue = "",
    readOnly,
    label,
    placeholder,
    name,
    disabled,
    clearLabel,
    onChange,
    onSubmit,
    onFocus,
    onBlur,
    class: className,
    style,
    ...rest
  }: SearchFieldProps = $props();

  const labels = useLabels();

  const control = controllable(
    () => rest,
    "value",
    () => rest.value ?? "",
    () => defaultValue,
    () => onChange,
  );
  let input = $state<HTMLInputElement>();
  followFormReset(() => input, control);
  // Nothing to clear in a field that cannot be changed.
  const clearable = $derived(control.current !== "" && !disabled && !readOnly);

  /** Moves the focus to the native input. */
  export function focus(options?: FocusOptions) {
    input?.focus(options);
  }

  /** Takes the focus from the native input. */
  export function blur() {
    input?.blur();
  }

  /** The native input, once it is on the page. */
  export function element(): HTMLInputElement | undefined {
    return input;
  }
</script>

<!-- TextField's box, so its part as well as its own. -->
<div
  {...rootAttributes(rest)}
  class={classes("acme-text-field", rootPart("SearchField"), className)}
  {style}
>
  <div class="acme-text-field__control acme-text-field__control--pill acme-text-field__group">
    <span class="acme-text-field__slot acme-text-field__slot--leading"
      ><Icon icon={search} size="sm" /></span
    >
    <!-- Escape clears only while there is something to clear; an empty field lets Escape
         through to whatever it sits in, such as a dialog. -->
    <input
      bind:this={input}
      type="text"
      role="searchbox"
      class="acme-text-field__input"
      aria-label={label}
      enterkeyhint="search"
      {placeholder}
      value={control.current}
      defaultValue={control.controlled ? control.current : defaultValue}
      readonly={readOnly}
      {name}
      {disabled}
      data-uses-escape={clearable ? "" : undefined}
      oninput={(event) => {
        control.set(event.currentTarget.value);
        if (!(event instanceof InputEvent && event.isComposing))
          keepValue(event.currentTarget, () => control.current);
      }}
      oncompositionend={(event) => keepValue(event.currentTarget, () => control.current)}
      onkeydown={(event) => {
        // While a composition is open, Enter and Escape belong to the input method.
        if (isCompositionKey(event)) return;
        if (event.key === "Enter" && onSubmit) {
          event.preventDefault();
          onSubmit(control.current);
        }
        if (event.key === "Escape" && clearable) {
          event.stopPropagation();
          control.set("");
        }
      }}
      onfocus={onFocus}
      onblur={onBlur}
    />
    {#if clearable}
      <span class="acme-text-field__slot acme-text-field__slot--trailing">
        <button
          type="button"
          aria-label={clearLabel ?? labels().clear}
          onclick={() => {
            control.set("");
            // The control is about to disappear, and focus would be lost with it.
            input?.focus();
          }}
          class="-me-1 flex size-acme-target-min cursor-pointer items-center justify-center rounded-acme-full hover:text-acme-field-text focus-visible:outline-(length:--acme-focus-width) focus-visible:outline-acme-border-focus focus-visible:outline-solid"
        >
          <Icon icon={circleX} size="sm" />
        </button>
      </span>
    {/if}
  </div>
</div>
