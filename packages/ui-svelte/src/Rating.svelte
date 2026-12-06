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
    rootAttributes,
    ratingOptions,
    ratingAtClick,
    ratingTabIndex,
  } from "@acme/ui-core";
  import * as machine from "@zag-js/rating-group";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";
  let props: RatingProps = $props();
  const id = $props.id();
  const defaults = useDefaults("Rating");
  const size = $derived(props.size ?? defaults().size ?? "md");
  const service = useMachine(machine.machine, () => ({
    id,
    ...ratingOptions(props),
    onValueChange: (details: machine.ValueChangeDetails) => props.onChange?.(details.value),
  }));
  const api = $derived(machine.connect(service, normalizeProps));
</script>

<div
  {...api.getRootProps()}
  {...rootAttributes(props)}
  class={classes("acme-rating", props.class)}
  style={props.style}
>
  <label {...api.getLabelProps()}>{props.label}</label>
  <div {...api.getControlProps()} class="acme-rating__control">
    {#each api.items as index (index)}
      <button
        type="button"
        role="radio"
        {...api.getItemProps({ index })}
        aria-roledescription={undefined}
        disabled={api.getItemState({ index }).disabled}
        tabindex={ratingTabIndex(api.getItemState({ index }))}
        class="acme-rating__item"
        onclick={(e) => {
          if (!props.readOnly && !props.disabled)
            api.setValue(ratingAtClick(e, index, props.allowHalf ?? false));
        }}
        ><Icon icon={star} {size} /><span class="acme-rating__fill"
          ><Icon icon={star} {size} filled /></span
        ></button
      >
    {/each}
  </div>
  <input {...api.getHiddenInputProps()} />
</div>
