<script module lang="ts">
  import type { PinInputBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type PinInputProps = PinInputBaseProps &
    RootProps & { onChange?: (value: string) => void; onComplete?: (value: string) => void };
</script>

<script lang="ts">
  import {
    classes,
    rootAttributes,
    pinInputKeyDown,
    pinInputMachineProps,
    pinSlots,
    restoreInvalidPinCharacter,
  } from "@acme/ui-core";
  import * as pinInput from "@zag-js/pin-input";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  let {
    defaultValue,
    onChange,
    onComplete,
    class: className,
    style,
    ...rest
  }: PinInputProps = $props();
  let draft = $state.raw<string[]>([]);
  const control = controllable<string>(
    () => rest,
    "value",
    () => rest.value ?? "",
    () => defaultValue ?? "",
    () => onChange,
  );
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, {
    get controlled() {
      return control.controlled;
    },
    reset() {
      control.reset();
      draft = [];
    },
  });
  const id = $props.id();
  const labels = useLabels();
  const service = useMachine(pinInput.machine, () => ({
    ...pinInputMachineProps(rest, labels()),
    id,
    ids: { root: rest.id },
    value: pinSlots(control.current, rest.length ?? 6, draft),
    onValueChange: (details) => {
      draft = details.value;
      control.set(details.valueAsString);
      if (details.value.length === (rest.length ?? 6) && details.value.every(Boolean))
        onComplete?.(details.valueAsString);
    },
  }));
  const api = $derived(pinInput.connect(service, normalizeProps));
  const help = $derived(rest.error ?? rest.description);
</script>

<div
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-pin-input", className),
    style,
  })}
  bind:this={root}
>
  <label {...api.getLabelProps()} class="acme-pin-input__label">{rest.label}</label>
  <div {...api.getControlProps()} class="acme-pin-input__control">
    {#each api.items as index (index)}<input
        {...mergeProps(api.getInputProps({ index }), {
          oninput: (event: Event) => restoreInvalidPinCharacter(event, index, api.value, rest.type),
          onkeydown: (event: KeyboardEvent) =>
            pinInputKeyDown(event, index, api.value, api.setValueAtIndex),
        })}
        aria-describedby={help ? `${id}-help` : undefined}
        class="acme-pin-input__input"
      />{/each}
  </div>
  <input {...api.getHiddenInputProps()} />
  <div aria-live="polite">
    {#if help}<span
        id={`${id}-help`}
        class={rest.error !== undefined ? "acme-pin-input__error" : "acme-pin-input__description"}
        >{help}</span
      >{/if}
  </div>
</div>
