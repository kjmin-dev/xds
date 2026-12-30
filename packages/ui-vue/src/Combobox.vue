<script setup lang="ts" generic="Value extends string = string">
import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX, x } from "@acme/tokens/icons";
import {
  asksToCreate,
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  comboboxOrderedValues,
  comboboxRemoveTagLabel,
  comboboxSelectedOptions,
  createItemPropsCache,
  createOptionScroller,
  isVirtual,
  onFormReset,
  readCssPx,
  type SelectOption,
  selectOptionIds,
  shouldRemoveLastComboboxTag,
  syncComboboxInput,
  VIRTUAL_ROW_PROPS_KEPT,
  comboboxKnownOptions,
  comboboxOptions,
  createQueryTeller,
  focusClearedField,
  isCreateOption,
  keepChosenLabel,
  optionGroupId,
  optionGroupProps,
  optionLines,
  optionSections,
  revealOptionLine,
  revealRow,
  withCreateOption,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
import { useVirtualRows } from "./virtual-rows.ts";

export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value> & {
  /**
   * `@create`: called with what was typed when the person chooses to create an option of it. With
   * it, a row after the matches offers that while no option has that name. The app adds the option
   * and chooses it.
   */
  onCreate?: (name: string) => void;
};

// A field for choosing one option—or with `multiple` any number of options shown as removable
// tags—from a list by typing part of its name. As the person types, the options whose label holds
// what was typed open under it, those that start with it first, and the first is highlighted, so
// Enter chooses it. When nothing matches, the list says so.
const {
  value: given,
  defaultValue,
  multiple = false,
  values: givenValues,
  defaultValues,
  label,
  options,
  placeholder,
  description,
  error,
  name,
  disabled = false,
  emptyLabel,
  clearable = false,
  // Vue reads a missing boolean as false.
  filter = true,
  loading = false,
  onCreate,
} = defineProps<ComboboxProps<Value>>();
const emit = defineEmits<{
  "update:value": [value: Value];
  "update:values": [values: Value[]];
  valuesChange: [values: Value[]];
  /** The person took the choice away with the control of `clearable`. */
  clear: [];
  /** What is in the field each time the person types, and "" as the list closes. */
  queryChange: [query: string];
}>();
const labels = useLabels();
const {
  value,
  set: setValue,
  controlled: singleControlled,
  reset: resetSingle,
} = useControllable<Value | undefined>(
  "value",
  () => given,
  () => defaultValue,
  (next) => {
    if (next !== undefined) emit("update:value", next);
  },
);
const {
  value: values,
  set: setValues,
  controlled: multiControlled,
  reset: resetMulti,
} = useControllable<readonly Value[]>(
  "values",
  () => givenValues ?? [],
  () => defaultValues ?? [],
  (next) => {
    emit("update:values", [...next]);
    emit("valuesChange", [...next]);
  },
);
const root = useTemplateRef<HTMLDivElement>("root");

// What the chosen options were, for an app that lists only the answers to a search.
const known = new Map<string, SelectOption<Value>>();
const all = computed(() =>
  comboboxKnownOptions(
    options,
    multiple ? values.value : value.value === undefined ? [] : [value.value],
    known,
    filter,
  ),
);
const ordered = computed(() => (multiple ? comboboxOrderedValues(all.value, values.value) : []));
const selectedTags = computed(() =>
  multiple ? comboboxSelectedOptions(all.value, ordered.value) : [],
);
const chosenLabel = computed(() =>
  multiple ? "" : (all.value.find((option) => option.value === value.value)?.label ?? ""),
);

const id = useId();
const descriptionId = `${id}-description`;
const errorId = `${id}-error`;
const invalid = computed(() => error !== undefined);
// What the person typed, which narrows the list. Choosing an option puts its label in the field
// without narrowing it, so the list opens on every option again.
const query = shallowRef("");
const tellQuery = createQueryTeller();
// What was typed last, which stays as the list closes: that comes before the machine says what
// was chosen.
let typed = "";
const setQuery = (next: string) => {
  query.value = next;
  tellQuery(next, (typed) => emit("queryChange", typed));
};
const listed = computed(() => comboboxOptions(options, query.value, filter));
// Not while the options are on their way: the one that is typed may be among them.
const creates = computed(() => onCreate !== undefined && !loading);
const shown = computed(() =>
  creates.value
    ? withCreateOption(
        listed.value,
        filter ? [] : all.value,
        query.value,
        labels.value.createOption,
      )
    : listed.value,
);
const lines = computed(() => optionLines(shown.value));
const collection = computed(() =>
  combobox.collection<SelectOption<Value>>({
    items: shown.value,
    itemToValue: (option) => option.value,
    itemToString: (option) => option.label,
    isItemDisabled: (option) => option.disabled === true,
  }),
);
const scroller = createOptionScroller();
// By all the options, not the ones that match: the list is drawn one way however far what the
// person typed has narrowed it.
const virtual = computed(() => isVirtual(options));
// It chooses nothing: the app does, once it has the option. The machine puts the row's own words
// in the field after this, so what the field has then is put back a moment later.
const create = () => {
  onCreate?.(typed.trim());
  setQuery("");
  queueMicrotask(() => {
    combobox.connect(service, normalizeProps).setInputValue(chosenLabel.value, "script");
  });
};
const service = useMachine(
  combobox.machine,
  computed(() => ({
    id,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual.value
      ? (details: combobox.ScrollToIndexDetails) => revealOptionLine(scroller, lines.value, details)
      : revealRow,
    collection: collection.value,
    multiple,
    closeOnSelect: !multiple,
    value: multiple ? [...ordered.value] : value.value === undefined ? [] : [value.value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      if (asksToCreate(details.value)) {
        create();
        return;
      }
      for (const item of details.items) known.set(item.value, item);
      if (multiple) {
        const chosen = details.value as Value[];
        setValues(
          comboboxOrderedValues(comboboxKnownOptions(options, chosen, known, filter), chosen),
        );
        setQuery("");
        return;
      }
      const next = details.value[0];
      if (next !== undefined) setValue(next as Value);
    },
    onInputValueChange: (details: combobox.InputValueChangeDetails) => {
      if (details.reason !== "input-change") return;
      typed = details.inputValue;
      setQuery(details.inputValue);
    },
    onOpenChange: (details: combobox.OpenChangeDetails) => {
      if (!details.open) setQuery("");
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    autoHighlight: true,
    selectionBehavior: (multiple ? "clear" : "replace") as "clear" | "replace",
    openOnClick: true,
    disabled,
    invalid: invalid.value,
    placeholder: multiple && selectedTags.value.length > 0 ? undefined : placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  })),
);
const api = computed(() => combobox.connect(service, normalizeProps));
const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
const itemProps = (option: SelectOption<Value>) =>
  keep(`item:${option.value}`, api.value.getItemProps({ item: option }));
const itemTextProps = (option: SelectOption<Value>) =>
  keep(`text:${option.value}`, api.value.getItemTextProps({ item: option }));
const content = useTemplateRef<HTMLDivElement>("content");
const { items: rowItems, style: rowStyle } = useVirtualRows(
  scroller,
  () => virtual.value,
  () => lines.value,
  () => api.value.open,
  () => content.value,
  `.${PARTS.groupLabel}, .${PARTS.item}`,
);
// How many options match, for a list that draws only some of them.
const rowCount = computed(() => (virtual.value ? shown.value.length : undefined));
let stopReset: (() => void) | undefined;
onMounted(() => {
  stopReset = onFormReset(root.value, () => {
    setQuery("");
    const isControlledField = multiple ? multiControlled() : singleControlled();
    if (!isControlledField) {
      if (multiple) {
        resetMulti();
        combobox.connect(service, normalizeProps).setInputValue("", "script");
      } else {
        resetSingle();
      }
    } else {
      syncComboboxInput(root.value, chosenLabel.value);
      if (multiple) combobox.connect(service, normalizeProps).setInputValue("", "script");
    }
  });
});
onBeforeUnmount(() => stopReset?.());
watch([() => api.value.open, () => api.value.inputValue, chosenLabel], () => {
  if (!filter) keepChosenLabel(api.value, chosenLabel.value);
});
const sections = computed(() => optionSections(rowItems.value, isCreateOption));
// Zag puts the chosen label back only when the list closes by a press outside; after Escape,
// text that names no option would stay in a field that has left it.
const input = computed(() =>
  mergeProps(api.value.getInputProps(), {
    onBlur: () => {
      const chosen = chosenLabel.value;
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosen) now.setInputValue(chosen, "script");
      if (multiple) setQuery("");
    },
    onKeydown: (event: KeyboardEvent) => {
      if (
        multiple &&
        !disabled &&
        shouldRemoveLastComboboxTag(event) &&
        (event.currentTarget as HTMLInputElement).value === "" &&
        ordered.value.length > 0
      ) {
        setValues(ordered.value.slice(0, -1));
      }
    },
  }),
);
function removeTag(itemValue: Value) {
  setValues(ordered.value.filter((item) => item !== itemValue));
  root.value?.querySelector<HTMLInputElement>("input.acme-combobox__input")?.focus();
}
const clear = (event: MouseEvent) => {
  if (multiple) setValues([]);
  else setValue(undefined);
  setQuery("");
  emit("clear");
  api.value.setInputValue("", "script");
  focusClearedField(event.currentTarget as HTMLElement);
};
</script>

<template>
  <div ref="root" v-bind="api.getRootProps()" class="acme-combobox">
    <label v-bind="api.getLabelProps()" :class="PARTS.label">{{ label }}</label>
    <div v-bind="api.getControlProps()" :class="PARTS.control">
      <div v-if="multiple" :class="PARTS.tags">
        <span v-for="option in selectedTags" :key="option.value" :class="PARTS.tag">
          <span :class="PARTS.tagLabel">{{ option.label }}</span>
          <button
            type="button"
            :disabled="disabled"
            :aria-label="comboboxRemoveTagLabel(labels, option.label)"
            :class="PARTS.tagRemove"
            @click="removeTag(option.value)"
          >
            <Icon :icon="x" size="xs" />
          </button>
        </span>
        <input
          v-bind="input"
          :aria-describedby="invalid ? errorId : description ? descriptionId : undefined"
          :class="PARTS.input"
        />
      </div>
      <input
        v-else
        v-bind="input"
        :aria-describedby="invalid ? errorId : description ? descriptionId : undefined"
        :class="PARTS.input"
      />
      <button
        v-if="clearable && !disabled && (multiple ? ordered.length > 0 : value !== undefined)"
        :id="`${id}-clear`"
        type="button"
        :aria-label="labels.clear"
        :aria-labelledby="`${id}-clear ${api.getLabelProps().id}`"
        :class="PARTS.clear"
        @click="clear"
      >
        <Icon :icon="circleX" size="sm" />
      </button>
      <Icon :icon="chevronsUpDown" size="sm" :class="PARTS.icon" />
    </div>
    <div :class="PARTS.footer">
      <span v-if="!invalid && description" :id="descriptionId" :class="PARTS.description">
        {{ description }}
      </span>
      <span :id="errorId" :class="PARTS.error" aria-live="polite">{{ error }}</span>
    </div>
    <!-- What a form submits: the option's value(s), where the field holds labels. -->
    <template v-if="name !== undefined">
      <template v-if="multiple">
        <input
          v-for="item in ordered"
          :key="item"
          type="hidden"
          :name="name"
          :value="item"
          :disabled="disabled"
        />
      </template>
      <input v-else type="hidden" :name="name" :value="value ?? ''" :disabled="disabled" />
    </template>
    <Portal>
      <div v-bind="api.getPositionerProps()" :class="PARTS.positioner">
        <!-- Zag hides it while closed. It goes at once, with no animation out: it comes and goes
             as the person types. -->
        <div v-bind="api.getContentProps()" ref="content" :class="PARTS.content">
          <!-- Keep the live region mounted so screen readers announce "No matches" when the
               filter empties, and keep the listbox mounted so aria-controls never dangles. -->
          <div v-bind="api.getEmptyProps()" :class="shown.length === 0 ? PARTS.empty : 'sr-only'">
            {{
              shown.length > 0
                ? ""
                : loading
                  ? labels.stateLoading
                  : (emptyLabel ?? labels.noMatches)
            }}
          </div>
          <div
            v-bind="api.getListProps()"
            :aria-multiselectable="multiple || undefined"
            :aria-busy="loading || undefined"
            :hidden="shown.length === 0"
            :data-virtual="virtual ? '' : undefined"
            :style="rowStyle"
            :class="PARTS.list"
          >
            <!-- `index` is where the option is among the ones that match, of which the list may
                 draw only some. -->
            <template v-if="api.open">
              <div
                v-for="section in sections"
                :key="section.key"
                v-bind="optionGroupProps(id, section)"
                :class="PARTS.group"
              >
                <div
                  v-if="section.named !== undefined"
                  :id="optionGroupId(id, section.named)"
                  data-row="heading"
                  :class="PARTS.groupLabel"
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
                  :class="PARTS.item"
                >
                  <span :class="PARTS.itemWords">
                    <span
                      v-bind="itemTextProps(option)"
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
                  <Icon
                    v-if="api.getItemState({ item: option }).selected"
                    :icon="check"
                    size="sm"
                  />
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Portal>
  </div>
</template>
