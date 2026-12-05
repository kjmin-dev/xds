<script setup lang="ts" generic="Value extends string = string">
import { space } from "@acme/tokens";
import {
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  keepMatchedHighlight,
  matchOptions,
  readCssPx,
  type SelectOption,
  selectOptionIds,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, shallowRef, useId, useTemplateRef, watch } from "vue";
import { useControllable, useFormReset } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value>;

// A field for choosing one option from a list by typing part of its name. As the person types,
// the options whose label holds what was typed open under it, those that start with it first,
// and the first is highlighted, so Enter chooses it. Choosing an option emits `update:value`,
// puts its label in the field and closes the list. Text that names no option goes back to the
// chosen option's label when the field is left. When nothing matches, the list says so.
const {
  value: given,
  defaultValue,
  label,
  options,
  placeholder,
  description,
  error,
  name,
  disabled = false,
  emptyLabel,
} = defineProps<ComboboxProps<Value>>();
const emit = defineEmits<{ "update:value": [value: Value] }>();
const labels = useLabels();
const { value, set, controlled, reset } = useControllable<Value | undefined>(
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
const descriptionId = `${id}-description`;
const errorId = `${id}-error`;
const invalid = computed(() => error !== undefined);
// What the person typed, which narrows the list. Choosing an option puts its label in the field
// without narrowing it, so the list opens on every option again.
const query = shallowRef("");
const shown = computed(() => matchOptions(options, query.value));
const collection = computed(() =>
  combobox.collection<SelectOption<Value>>({
    items: shown.value,
    itemToValue: (option) => option.value,
    itemToString: (option) => option.label,
  }),
);
const service = useMachine(
  combobox.machine,
  computed(() => ({
    id,
    collection: collection.value,
    value: value.value === undefined ? [] : [value.value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      const next = details.value[0];
      if (next !== undefined) set(next as Value);
    },
    onInputValueChange: (details: combobox.InputValueChangeDetails) => {
      if (details.reason === "input-change") query.value = details.inputValue;
    },
    onOpenChange: (details: combobox.OpenChangeDetails) => {
      if (!details.open) query.value = "";
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    inputBehavior: "autohighlight" as const,
    selectionBehavior: "replace" as const,
    openOnClick: true,
    disabled,
    invalid: invalid.value,
    placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  })),
);
const api = computed(() => combobox.connect(service, normalizeProps));
watch(
  [() => api.value.open, () => api.value.highlightedValue, shown],
  () => keepMatchedHighlight(api.value, shown.value),
  { flush: "sync" },
);
// Zag puts the chosen label back only when the list closes by a press outside; after Escape,
// text that names no option would stay in a field that has left it.
const input = computed(() =>
  mergeProps(api.value.getInputProps(), {
    onBlur: () => {
      const chosen = options.find((option) => option.value === value.value)?.label ?? "";
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosen) now.setInputValue(chosen, "script");
    },
  }),
);
</script>

<template>
  <div ref="root" v-bind="api.getRootProps()" class="acme-combobox">
    <label v-bind="api.getLabelProps()" :class="PARTS.label">{{ label }}</label>
    <div v-bind="api.getControlProps()" :class="PARTS.control">
      <input
        v-bind="input"
        :aria-describedby="invalid ? errorId : description ? descriptionId : undefined"
        :class="PARTS.input"
      />
      <Icon name="chevrons-up-down" size="sm" :class="PARTS.icon" />
    </div>
    <div :class="PARTS.footer">
      <span v-if="!invalid && description" :id="descriptionId" :class="PARTS.description">
        {{ description }}
      </span>
      <span :id="errorId" :class="PARTS.error" aria-live="polite">{{ error }}</span>
    </div>
    <!-- What a form submits: the option's value, where the field holds its label. -->
    <input v-if="name !== undefined" type="hidden" :name="name" :value="value ?? ''" />
    <Portal>
      <div v-bind="api.getPositionerProps()" :class="PARTS.positioner">
        <!-- Zag hides it while closed. It goes at once, with no animation out: it comes and goes
             as the person types. -->
        <div v-bind="api.getContentProps()" :class="PARTS.content">
          <!-- Keep the live region mounted so screen readers announce "No matches" when the
               filter empties, and keep the listbox mounted so aria-controls never dangles. -->
          <div v-bind="api.getEmptyProps()" :class="shown.length === 0 ? PARTS.empty : 'sr-only'">
            {{ shown.length === 0 ? (emptyLabel ?? labels.noMatches) : "" }}
          </div>
          <div v-bind="api.getListProps()" :hidden="shown.length === 0" :class="PARTS.list">
            <div
              v-for="(option, index) in shown"
              :key="option.value"
              v-bind="api.getItemProps({ item: option })"
              :aria-labelledby="selectOptionIds(id, index).label"
              :aria-describedby="
                option.description ? selectOptionIds(id, index).description : undefined
              "
              :class="PARTS.item"
            >
              <span :class="PARTS.itemWords">
                <span
                  v-bind="api.getItemTextProps({ item: option })"
                  :id="selectOptionIds(id, index).label"
                  :class="PARTS.itemLabel"
                >
                  {{ option.label }}
                </span>
                <span
                  v-if="option.description"
                  :id="selectOptionIds(id, index).description"
                  :class="PARTS.itemDescription"
                >
                  {{ option.description }}
                </span>
              </span>
              <Icon v-if="api.getItemState({ item: option }).selected" name="check" size="sm" />
            </div>
          </div>
        </div>
      </div>
    </Portal>
  </div>
</template>
