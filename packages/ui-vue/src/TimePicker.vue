<script setup lang="ts">
// A field for choosing a time of day. Closed, it looks like a Select with a clock: the chosen
// time on the locale's own clock ("9:30 AM", "09:30"). Pressed, it opens the times from `min` to
// `max`, `step` minutes apart, under itself, with the chosen one in view; choosing one sets the
// value as `HH:MM` on a 24-hour clock and closes the list.
//
// The field is a button that says it opens a list box, as a Select's does: the arrow keys move,
// typing the hour jumps to it, and Enter chooses. Without `value` it keeps its own choice, from
// `defaultValue`.
import { space } from "@acme/tokens";
import { check, circleX, clock } from "@acme/tokens/icons";
import {
  createItemPropsCache,
  createRowScroller,
  type IsoTime,
  isVirtual,
  keepListKeys,
  pageRowValue,
  readCssPx,
  type SelectOption,
  type TimePickerBaseProps,
  timeOptions,
  timePickerIds,
  timePickerLocale,
  underlayLayerStyle,
  VIRTUAL_ROW_PROPS_KEPT,
  focusClearedField,
} from "@acme/ui-core";
import * as select from "@zag-js/select";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import { useModalPopover } from "./modal-popover.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { IsoTime } from "@acme/ui-core";

export type TimePickerProps = TimePickerBaseProps;

type KeyHandler = (event: KeyboardEvent) => void;

const {
  value: given,
  defaultValue,
  label,
  min,
  max,
  step,
  placeholder,
  description,
  error,
  name,
  disabled = false,
  locale,
  clearable = false,
} = defineProps<TimePickerProps>();
// `v-model:value`: the chosen time, as `HH:MM` on a 24-hour clock.
const emit = defineEmits<{
  "update:value": [value: IsoTime];
  /** The person took the time away with the control of `clearable`. */
  clear: [];
}>();
const labels = useLabels();
const { value, set, controlled, reset } = useControllable<IsoTime | undefined>(
  "value",
  () => given,
  () => defaultValue,
  (next) => {
    if (next !== undefined) emit("update:value", next);
  },
);
const root = useTemplateRef<HTMLDivElement>("root");
useFormReset(() => root.value, controlled, reset);

const id = useId();
const ids = timePickerIds(id);
const invalid = computed(() => error !== undefined);
const options = computed(() =>
  timeOptions({ min, max, step, value: value.value }, timePickerLocale(locale)),
);
const collection = computed(() =>
  select.collection<SelectOption<IsoTime>>({
    items: options.value,
    itemToValue: (option) => option.value,
    itemToString: (option) => option.label,
  }),
);
const scroller = createRowScroller();
// A step of a minute or two makes a list of hundreds of times, which draws the rows in view.
const virtual = computed(() => isVirtual(options.value));
const service = useMachine(
  select.machine,
  computed(() => ({
    id,
    collection: collection.value,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual.value ? scroller.reveal : undefined,
    value: value.value === undefined ? [] : [value.value],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<IsoTime>>) => {
      const next = details.value[0];
      if (next !== undefined) set(next);
    },
    disabled,
    invalid: invalid.value,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  })),
);
const api = computed(() => select.connect(service, normalizeProps));
const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
const itemProps = (option: SelectOption<IsoTime>) =>
  keep(`item:${option.value}`, api.value.getItemProps({ item: option }));
const itemTextProps = (option: SelectOption<IsoTime>) =>
  keep(`text:${option.value}`, api.value.getItemTextProps({ item: option }));
// As in Select: a handler taken from the machine when the key comes reads whether a search by
// typing is still under way.
const current = () => select.connect(service, normalizeProps);
// A span: the field is a button, which a <label> cannot point at.
const labelProps = computed(() => {
  const { for: _, ...rest } = api.value.getLabelProps();
  return rest;
});
const triggerProps = computed(() => {
  const {
    role: _role,
    "aria-invalid": _invalid,
    "aria-required": _required,
    onKeydown: _onKeydown,
    ...rest
  } = api.value.getTriggerProps();
  return {
    ...rest,
    onKeydown: (event: KeyboardEvent) => {
      if (!api.value.open && (event.key === "Home" || event.key === "End")) return;
      (current().getTriggerProps().onKeydown as KeyHandler | undefined)?.(event);
    },
  };
});
const positioner = useTemplateRef<HTMLDivElement>("positioner");
const surface = useTemplateRef<HTMLDivElement>("surface");
useModalPopover(
  () => api.value.open,
  () => positioner.value,
);
const present = usePresence(
  () => api.value.open,
  () => [surface.value],
);
const {
  items: rowItems,
  start: rowStart,
  style: rowStyle,
  count: rowCount,
} = useVirtualRows(
  scroller,
  () => virtual.value,
  () => collection.value.items,
  () => present.value,
  () => surface.value,
  ".acme-time-picker__item",
);
const content = computed(() => {
  const { onKeydown: _onKeydown, ...rest } = api.value.getContentProps();
  return {
    ...rest,
    onKeydown: (event: KeyboardEvent) => {
      keepListKeys(
        event,
        surface.value,
        virtual.value
          ? (direction) =>
              pageRowValue(scroller, collection.value.items, current().highlightedValue, direction)
          : ".acme-time-picker__item:not([data-disabled])",
        (next) => api.value.setHighlightedValue(next),
      );
      (current().getContentProps().onKeydown as KeyHandler | undefined)?.(event);
    },
  };
});
const clear = (event: MouseEvent) => {
  set(undefined);
  emit("clear");
  focusClearedField(event.currentTarget as HTMLElement);
};
</script>

<template>
  <div ref="root" v-bind="api.getRootProps()" class="acme-time-picker">
    <span v-bind="labelProps" class="acme-time-picker__label">{{ label }}</span>
    <div class="acme-time-picker__control">
      <button
        v-bind="triggerProps"
        :aria-labelledby="`${ids.value} ${labelProps.id}`"
        :aria-describedby="invalid ? ids.error : description ? ids.description : undefined"
        class="acme-time-picker__trigger"
      >
        <span v-bind="api.getValueTextProps()" :id="ids.value" class="acme-time-picker__value">
          {{ api.valueAsString || placeholder }}
        </span>
        <Icon :icon="clock" size="sm" class="text-acme-field-placeholder" />
      </button>
      <button
        v-if="clearable && !disabled && value !== undefined"
        :id="`${id}-clear`"
        type="button"
        :aria-label="labels.clear"
        :aria-labelledby="`${id}-clear ${labelProps.id}`"
        class="acme-time-picker__clear"
        @click="clear"
      >
        <Icon :icon="circleX" size="sm" />
      </button>
    </div>
    <div class="acme-time-picker__footer">
      <span
        v-if="!invalid && description"
        :id="ids.description"
        class="acme-time-picker__description"
      >
        {{ description }}
      </span>
      <span :id="ids.error" class="acme-time-picker__error" aria-live="polite">{{ error }}</span>
    </div>
    <!-- What a form submits: the time as HH:MM, where the field shows it on the locale's clock. -->
    <input
      v-if="name !== undefined"
      type="hidden"
      :name="name"
      :value="value ?? ''"
      :disabled="disabled"
    />
    <Portal v-if="present">
      <div
        v-if="api.open"
        class="acme-time-picker__underlay"
        :style="underlayLayerStyle(api.getPositionerProps().style)"
        @mousedown.prevent
      />
      <div ref="positioner" v-bind="api.getPositionerProps()" class="acme-time-picker__positioner">
        <div v-bind="content" ref="surface" :hidden="false" class="acme-time-picker__content">
          <div v-bind="api.getListProps()" :style="rowStyle" class="acme-time-picker__list">
            <div
              v-for="(option, offset) in rowItems"
              :key="option.value"
              v-memo="[
                itemProps(option),
                itemTextProps(option),
                api.getItemState({ item: option }).selected,
                option.label,
                rowStart + offset,
                rowCount,
              ]"
              v-bind="itemProps(option)"
              :aria-posinset="rowCount === undefined ? undefined : rowStart + offset + 1"
              :aria-setsize="rowCount"
              class="acme-time-picker__item"
            >
              <span class="acme-time-picker__item-words">
                <span v-bind="itemTextProps(option)" class="acme-time-picker__item-label">
                  {{ option.label }}
                </span>
              </span>
              <Icon v-if="api.getItemState({ item: option }).selected" :icon="check" size="sm" />
            </div>
          </div>
        </div>
      </div>
    </Portal>
  </div>
</template>
