<script module lang="ts">
  import type { NumberFieldBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type NumberFieldProps = NumberFieldBaseProps &
    RootProps & {
      onChange?: (value: number | null) => void;
      onCommit?: (value: number | null) => void;
    };
</script>

<script lang="ts">
  import {
    classes,
    numberFieldAria,
    numberFieldMachineProps,
    onNumberFieldFormReset,
    rootAttributes,
    syncNumberFieldInputs,
  } from "@acme/ui-core";
  import * as numberInput from "@zag-js/number-input";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import { controllable } from "./controllable.svelte.ts";
  import { createDirection } from "./direction.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  let {
    defaultValue,
    onChange,
    onCommit,
    class: className,
    style,
    ...rest
  }: NumberFieldProps = $props();
  const control = controllable<number | null>(
    () => rest,
    "value",
    () => rest.value ?? null,
    () => defaultValue ?? null,
    () => onChange,
  );
  let root = $state<HTMLDivElement>();
  let resetting = false;
  const id = $props.id();
  const labels = useLabels();
  const direction = createDirection();
  const service = useMachine(numberInput.machine, () => ({
    ...numberFieldMachineProps({ ...rest, defaultValue }, labels()),
    dir: direction.current,
    id,
    ids: { root: rest.id },
    value: control.current,
    onValueChange: (details) => {
      if (!resetting) control.set(details.value);
    },
    onValueCommit: (details) => onCommit?.(details.value),
  }));
  const api = $derived(numberInput.connect(service, normalizeProps));
  $effect(() =>
    onNumberFieldFormReset(root, {
      controlled: () => untrack(() => control.controlled),
      onResetting: (next) => {
        resetting = next;
      },
      reset: () => control.reset(),
      sync: () => untrack(() => syncNumberFieldInputs(root, api.value, api.formattedValue)),
    }),
  );
  const help = $derived(rest.error ?? rest.description);
</script>

<div
  {@attach direction.track}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-number-field", className),
    style,
  })}
  bind:this={root}
>
  <label {...api.getLabelProps()} class="acme-number-field__label">{rest.label}</label>
  <div {...api.getControlProps()} class="acme-number-field__control">
    <button type="button" {...api.getDecrementTriggerProps()} class="acme-number-field__button"
      ><span aria-hidden="true">−</span></button
    >
    <input
      {...api.getInputProps()}
      {...numberFieldAria(api.value, rest)}
      aria-describedby={help ? `${id}-help` : undefined}
      class="acme-number-field__input"
    />
    <button type="button" {...api.getIncrementTriggerProps()} class="acme-number-field__button"
      ><span aria-hidden="true">+</span></button
    >
  </div>
  <input {...api.getHiddenInputProps()} />
  <div aria-live="polite">
    {#if help}<span
        id={`${id}-help`}
        class={rest.error !== undefined
          ? "acme-number-field__error"
          : "acme-number-field__description"}>{help}</span
      >{/if}
  </div>
</div>
