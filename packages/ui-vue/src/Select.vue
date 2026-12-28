<script setup lang="ts" generic="Value extends string = string">
// A field for choosing one option from a list too long to show at once. Closed, it looks like a
// TextField; pressed, it opens the list under itself with a Menu's surface, as wide as the
// field. Choosing an option sets the value and closes the list; a press outside or Escape
// closes it too.
//
// The field is a button that says it opens a list box and whether the list is open. In the list
// the arrow keys move, typing jumps to an option, and Enter chooses. The chosen option is
// selected for assistive technology and marked with a check.
//
// With `multiple`, any number of options can be chosen: choosing one adds it or takes it away,
// the list stays open, and `v-model:values` (`valuesChange`) gets them all. The list box says
// that several can be chosen.
import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX } from "@acme/tokens/icons";
import {
  createItemPropsCache,
  createRowScroller,
  hiddenSelectOptions,
  isVirtual,
  keepListKeys,
  keepSubmittedAfterReset,
  orderedValues,
  pageRowValue,
  readCssPx,
  type SelectBaseProps,
  type SelectOption,
  selectedLabels,
  selectOptionIds,
  underlayLayerStyle,
  VIRTUAL_ROW_PROPS_KEPT,
  focusClearedField,
  listedOptions,
  optionGroupId,
  optionSections,
} from "@acme/ui-core";
import * as select from "@zag-js/select";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import { useModalPopover } from "./modal-popover.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { SelectOption } from "@acme/ui-core";

export type SelectProps<Value extends string = string> = SelectBaseProps<Value>;

type KeyHandler = (event: KeyboardEvent) => void;

// `v-model:value`, written out rather than with defineModel: a choice is never undefined, and
// defineModel would say that it can be. See useControllable too.
const {
  value: given,
  defaultValue,
  label,
  options: givenOptions,
  placeholder,
  description,
  error,
  name,
  disabled = false,
  multiple = false,
  values: givenValues,
  defaultValues,
  clearable = false,
} = defineProps<SelectProps<Value>>();
const emit = defineEmits<{
  "update:value": [value: Value];
  /** The chosen options of a select with `multiple`, in the options' order. */
  "update:values": [values: Value[]];
  valuesChange: [values: Value[]];
  /** The person took the choice away with the control of `clearable`. */
  clear: [];
}>();
const labels = useLabels();
const options = computed(() => listedOptions(givenOptions));
const { value, set } = useControllable<Value | undefined>(
  "value",
  () => given,
  () => defaultValue,
  (next) => {
    if (next !== undefined) emit("update:value", next);
  },
);

const { value: values, set: setValues } = useControllable<readonly Value[]>(
  "values",
  () => givenValues,
  () => defaultValues ?? [],
  (next) => {
    emit("update:values", [...next]);
    emit("valuesChange", [...next]);
  },
);

const id = useId();
const valueId = `${id}-value`;
const descriptionId = `${id}-description`;
const errorId = `${id}-error`;
const invalid = computed(() => error !== undefined);
const collection = computed(() =>
  select.collection<SelectOption<Value>>({
    items: [...options.value],
    itemToValue: (option) => option.value,
    itemToString: (option) => option.label,
    isItemDisabled: (option) => option.disabled === true,
  }),
);
const scroller = createRowScroller();
const virtual = computed(() => isVirtual(options.value));
const hiddenOptions = computed(() =>
  hiddenSelectOptions(
    options.value,
    virtual.value,
    multiple ? values.value : value.value === undefined ? [] : [value.value],
    multiple ? (defaultValues ?? []) : defaultValue === undefined ? [] : [defaultValue],
  ),
);
const service = useMachine(
  select.machine,
  computed(() => ({
    id,
    collection: collection.value,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual.value ? scroller.reveal : undefined,
    value: multiple ? [...values.value] : value.value === undefined ? [] : [value.value],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<Value>>) => {
      if (multiple) {
        setValues(orderedValues(options.value, details.value as Value[]));
        return;
      }
      const next = details.value[0];
      if (next !== undefined) set(next as Value);
    },
    multiple,
    // Several are chosen one after another, so the list stays until the person closes it.
    closeOnSelect: !multiple,
    disabled,
    invalid: invalid.value,
    name,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      // The list keeps this far from the window's edges.
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  })),
);
const api = computed(() => select.connect(service, normalizeProps));
const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
const itemProps = (option: SelectOption<Value>) =>
  keep(`item:${option.value}`, api.value.getItemProps({ item: option }));
const itemTextProps = (option: SelectOption<Value>) =>
  keep(`text:${option.value}`, api.value.getItemTextProps({ item: option }));
// Zag's key handlers read whether a search by typing is under way when the field renders, and
// a search ends on a timer, which renders nothing: long after a search, Space would still
// search for a space instead of opening the list or choosing. A handler taken from the machine
// when the key comes reads it then.
const current = () => select.connect(service, normalizeProps);
const hidden = useTemplateRef<HTMLSelectElement>("hidden");
let stopReset: (() => void) | undefined;
onMounted(() => {
  stopReset = keepSubmittedAfterReset(hidden.value, () => current().value);
});
onBeforeUnmount(() => stopReset?.());
// A span: the field is a button, which a <label> cannot point at. A press on it still focuses
// the field.
const labelProps = computed(() => {
  const { for: _, ...rest } = api.value.getLabelProps();
  return rest;
});
// A button that opens a list box, rather than Zag's combobox: named by the chosen option and
// then the label, and described by the help or the error. The error is said there, so the
// button itself does not claim to be invalid or required.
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
    // Home and End leave a closed field to the page; Zag would choose the first or the last
    // option.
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
  ".acme-select__item",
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
          : ".acme-select__item:not([data-disabled])",
        (next) => api.value.setHighlightedValue(next),
      );
      (current().getContentProps().onKeydown as KeyHandler | undefined)?.(event);
    },
  };
});
const sections = computed(() => optionSections(rowItems.value, rowStart.value, virtual.value));
const clear = (event: MouseEvent) => {
  if (multiple) setValues([]);
  else set(undefined);
  emit("clear");
  focusClearedField(event.currentTarget as HTMLElement);
};
</script>

<template>
  <div v-bind="api.getRootProps()" class="acme-select">
    <span v-bind="labelProps" class="acme-select__label">{{ label }}</span>
    <div class="acme-select__control">
      <button
        v-bind="triggerProps"
        :aria-labelledby="`${valueId} ${labelProps.id}`"
        :aria-describedby="invalid ? errorId : description ? descriptionId : undefined"
        class="acme-select__trigger"
      >
        <!-- The chosen option's label alone: the list's rows also hold a description and a
             check, which do not belong in the field. -->
        <span v-bind="api.getValueTextProps()" :id="valueId" class="acme-select__value">
          {{ (multiple ? selectedLabels(options, values) : api.valueAsString) || placeholder }}
        </span>
        <Icon :icon="chevronsUpDown" size="sm" class="text-acme-field-placeholder" />
      </button>
      <button
        v-if="clearable && !disabled && (multiple ? values.length > 0 : value !== undefined)"
        :id="`${id}-clear`"
        type="button"
        :aria-label="labels.clear"
        :aria-labelledby="`${id}-clear ${labelProps.id}`"
        class="acme-select__clear"
        @click="clear"
      >
        <Icon :icon="circleX" size="sm" />
      </button>
    </div>
    <!-- One line under the box: the help, or the error in its place. The error stays mounted as
         a live region so assistive technology announces it when it appears. -->
    <div class="acme-select__footer">
      <span v-if="!invalid && description" :id="descriptionId" class="acme-select__description">
        {{ description }}
      </span>
      <span :id="errorId" class="acme-select__error" aria-live="polite">{{ error }}</span>
    </div>
    <!-- What a form submits; in a select of one, the first option stands for no choice. Zag's
         props hide it from assistive technology, which uses the trigger. A list of very many
         options is taken out of the page's layout, where the browser would measure every option
         to size a field nobody sees: it is submitted and reset all the same, and only the
         browser's autofill passes it by. -->
    <select v-bind="api.getHiddenSelectProps()" ref="hidden" :hidden="virtual || undefined">
      <option v-if="!multiple" value="" />
      <option v-for="option in hiddenOptions" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <Portal v-if="present">
      <!-- Takes a press outside, which then only closes the list. The focus stays in the list
           until the list hands it back to the field. -->
      <div
        v-if="api.open"
        class="acme-select__underlay"
        :style="underlayLayerStyle(api.getPositionerProps().style)"
        @mousedown.prevent
      />
      <div ref="positioner" v-bind="api.getPositionerProps()" class="acme-select__positioner">
        <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
        <div v-bind="content" ref="surface" :hidden="false" class="acme-select__content">
          <div v-bind="api.getListProps()" :style="rowStyle" class="acme-select__list">
            <!-- Named by its label alone, as the field shows it; the help line describes it.
                 `rowStart + offset` is where the option is among them all, of which the list
                 may draw only some. -->
            <div
              v-for="section in sections"
              :key="section.key"
              :role="section.label === undefined ? 'presentation' : 'group'"
              :aria-labelledby="
                section.label === undefined ? undefined : optionGroupId(id, section)
              "
              class="acme-select__group"
            >
              <div
                v-if="section.label !== undefined"
                :id="optionGroupId(id, section)"
                class="acme-select__group-label"
              >
                {{ section.label }}
              </div>
              <div
                v-for="{ option, index } in section.rows"
                :key="option.value"
                v-memo="[
                  itemProps(option),
                  itemTextProps(option),
                  api.getItemState({ item: option }).selected,
                  option.label,
                  option.description,
                  index,
                  rowCount,
                ]"
                v-bind="itemProps(option)"
                :aria-labelledby="selectOptionIds(id, index).label"
                :aria-describedby="
                  option.description ? selectOptionIds(id, index).description : undefined
                "
                :aria-posinset="rowCount === undefined ? undefined : index + 1"
                :aria-setsize="rowCount"
                class="acme-select__item"
              >
                <span class="acme-select__item-words">
                  <span
                    v-bind="itemTextProps(option)"
                    :id="selectOptionIds(id, index).label"
                    class="acme-select__item-label"
                  >
                    {{ option.label }}
                  </span>
                  <span
                    v-if="option.description"
                    :id="selectOptionIds(id, index).description"
                    class="acme-select__item-description"
                  >
                    {{ option.description }}
                  </span>
                </span>
                <!-- Unnamed, unlike a Menu's: the option itself reports that it is selected. -->
                <Icon v-if="api.getItemState({ item: option }).selected" :icon="check" size="sm" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  </div>
</template>
