<!--
  @component
  A field for choosing a time of day. Closed, it looks like a Select with a clock: the chosen time
  on the locale's own clock ("9:30 AM", "09:30"). Pressed, it opens the times from `min` to `max`,
  `step` minutes apart, under itself, with the chosen one in view; choosing one calls `onChange`
  with it as `HH:MM` and closes the list.

  The field is a button that says it opens a list box, as a Select's does: the arrow keys move,
  typing the hour jumps to it, and Enter chooses. Without `value` it keeps its own choice, from
  `defaultValue`.
-->
<script module lang="ts">
  import type { IsoTime, TimePickerBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { IsoTime } from "@acme/ui-core";

  export type TimePickerProps = TimePickerBaseProps &
    RootProps & {
      /** Called with the chosen time, as `HH:MM` on a 24-hour clock. */
      onChange?: (value: IsoTime) => void;
      /** Called when the person takes the time away with the control of `clearable`. */
      onClear?: () => void;
    };
</script>

<script lang="ts">
  import { space } from "@acme/tokens";
  import { check, circleX, clock } from "@acme/tokens/icons";
  import {
    classes,
    createItemPropsCache,
    createRowScroller,
    isVirtual,
    keepListKeys,
    pageRowValue,
    readCssPx,
    rootAttributes,
    type SelectOption,
    timeOptions,
    timePickerIds,
    timePickerLocale,
    underlayLayerStyle,
    VIRTUAL_ROW_PROPS_KEPT,
    focusClearedField,
  } from "@acme/ui-core";
  import * as select from "@zag-js/select";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import type { HTMLAttributes, HTMLLabelAttributes } from "svelte/elements";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import { modalPopover } from "./modal-popover.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  type KeyHandler = (event: KeyboardEvent) => void;

  // `value` stays in the rest, where whether it is given at all can be asked.
  let {
    label,
    defaultValue,
    min,
    max,
    step,
    placeholder,
    description,
    error,
    name,
    disabled,
    locale,
    onChange,
    clearable = false,
    onClear,
    class: className,
    style,
    ...rest
  }: TimePickerProps = $props();

  const labels = useLabels();

  const control = controllable<IsoTime | undefined>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue,
    () => (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const value = $derived(control.current);
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, control);

  const id = $props.id();
  const ids = timePickerIds(id);
  const invalid = $derived(error !== undefined);
  const options = $derived(timeOptions({ min, max, step, value }, timePickerLocale(locale)));
  const collection = $derived(
    select.collection<SelectOption<IsoTime>>({
      items: options,
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
    }),
  );
  const scroller = createRowScroller();
  // A step of a minute or two makes a list of hundreds of times, which draws the rows in view.
  const virtual = $derived(isVirtual(options));
  const service = useMachine(select.machine, () => ({
    id,
    collection,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual ? scroller.reveal : undefined,
    value: value === undefined ? [] : [value],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<IsoTime>>) => {
      const next = details.value[0];
      if (next !== undefined) control.set(next);
    },
    disabled,
    invalid,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = $derived(select.connect(service, normalizeProps));
  // The rows' props as they last were while they draw the same, so that a step of the highlight
  // sets the attributes and the handlers of the two rows it moves between, not of every row.
  const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
  // As in Select: a handler taken from the machine when the key comes reads whether a search by
  // typing is still under way.
  const current = () => select.connect(service, normalizeProps);
  // A span: the field is a button, which a <label> cannot point at.
  const labelProps = $derived.by(() => {
    const { for: _, ...rest } = api.getLabelProps() as HTMLLabelAttributes;
    return rest as HTMLAttributes<HTMLSpanElement>;
  });
  const triggerProps = $derived.by(() => {
    const {
      role: _role,
      "aria-invalid": _invalid,
      "aria-required": _required,
      onkeydown: _onKeyDown,
      ...rest
    } = api.getTriggerProps();
    return {
      ...rest,
      onkeydown: (event: KeyboardEvent) => {
        if (!api.open && (event.key === "Home" || event.key === "End")) return;
        (current().getTriggerProps().onkeydown as KeyHandler | undefined)?.(event);
      },
    };
  });
  let positioner = $state<HTMLDivElement>();
  let surface = $state<HTMLDivElement>();
  modalPopover(
    () => api.open,
    () => positioner,
  );
  const present = createPresence(
    () => api.open,
    () => [surface],
  );
  const rows = createVirtualRows(
    scroller,
    () => virtual,
    () => collection.items,
    present,
    () => surface,
    ".acme-time-picker__item",
  );
  const content = $derived.by(() => {
    const { onkeydown: _onKeyDown, ...rest } = api.getContentProps();
    return mergeProps(rest, {
      onkeydown: (event: KeyboardEvent) => {
        keepListKeys(
          event,
          surface,
          virtual
            ? (direction) =>
                pageRowValue(scroller, collection.items, current().highlightedValue, direction)
            : ".acme-time-picker__item:not([data-disabled])",
          (value) => api.setHighlightedValue(value),
        );
        (current().getContentProps().onkeydown as KeyHandler | undefined)?.(event);
      },
    });
  });
</script>

<!-- Merged, so that the app's style joins any the machine writes on the root. -->
<div
  bind:this={root}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-time-picker", className),
    style,
  })}
>
  <span {...labelProps} class="acme-time-picker__label">{label}</span>
  <div class="acme-time-picker__control">
    <button
      {...triggerProps}
      aria-labelledby={`${ids.value} ${labelProps.id}`}
      aria-describedby={invalid ? ids.error : description ? ids.description : undefined}
      class="acme-time-picker__trigger"
    >
      <span {...api.getValueTextProps()} id={ids.value} class="acme-time-picker__value"
        >{api.valueAsString || placeholder}</span
      >
      <Icon icon={clock} size="sm" class="text-acme-field-placeholder" />
    </button>
    {#if clearable && !disabled && value !== undefined}
      <button
        type="button"
        id={`${id}-clear`}
        aria-label={labels().clear}
        aria-labelledby={`${id}-clear ${labelProps.id}`}
        onclick={(event) => {
          control.set(undefined);
          onClear?.();
          focusClearedField(event.currentTarget);
        }}
        class="acme-time-picker__clear"
      >
        <Icon icon={circleX} size="sm" />
      </button>
    {/if}
  </div>
  <div class="acme-time-picker__footer">
    {#if !invalid && description}
      <span id={ids.description} class="acme-time-picker__description">{description}</span>
    {/if}
    <span id={ids.error} class="acme-time-picker__error" aria-live="polite">{error}</span>
  </div>
  <!-- What a form submits: the time as HH:MM, where the field shows it on the locale's clock. -->
  {#if name !== undefined}
    <input type="hidden" {name} value={value ?? ""} {disabled} />
  {/if}
  {#if present()}
    <Portal>
      {#if api.open}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="acme-time-picker__underlay"
          style:--layer-index={underlayLayerStyle(api.getPositionerProps().style)?.[
            "--layer-index"
          ]}
          onmousedown={(event) => event.preventDefault()}
        ></div>
      {/if}
      <div
        {...api.getPositionerProps()}
        bind:this={positioner}
        class="acme-time-picker__positioner"
      >
        <div {...content} bind:this={surface} hidden={false} class="acme-time-picker__content">
          <div
            {...api.getListProps()}
            style:--acme-rows-before={rows.style?.["--acme-rows-before"]}
            style:--acme-rows-after={rows.style?.["--acme-rows-after"]}
            class="acme-time-picker__list"
          >
            {#each rows.items as option, offset (option.value)}
              <div
                {...keep(`item:${option.value}`, api.getItemProps({ item: option }))}
                aria-posinset={rows.count === undefined ? undefined : rows.start + offset + 1}
                aria-setsize={rows.count}
                class="acme-time-picker__item"
              >
                <span class="acme-time-picker__item-words">
                  <span
                    {...keep(`text:${option.value}`, api.getItemTextProps({ item: option }))}
                    class="acme-time-picker__item-label">{option.label}</span
                  >
                </span>
                {#if api.getItemState({ item: option }).selected}
                  <Icon icon={check} size="sm" />
                {/if}
              </div>
            {/each}
          </div>
        </div>
      </div>
    </Portal>
  {/if}
</div>
