<script setup lang="ts">
import { x } from "@acme/tokens/icons";
import {
  addTagValue,
  filterTagSuggestions,
  formatRemoveTagLabel,
  removeTagAt,
  revealTagSuggestion,
  tagInputAttributes,
  tagInputKey,
  tagSuggestionId,
  type TagSuggestionState,
  takeTypedComma,
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { computed, ref, useId, useTemplateRef } from "vue";
import Chip from "./Chip.vue";
import { useFormReset } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type { TagInputSize } from "@acme/ui-core";
export type TagInputProps = TagInputBaseProps;

const props = withDefaults(defineProps<TagInputProps>(), {
  values: undefined,
  defaultValues: () => [],
  allowDuplicates: false,
  name: undefined,
  disabled: false,
});
const emit = defineEmits<{
  valuesChange: [values: string[]];
}>();

const defaults = useDefaults("TagInput", () => ({ size: props.size }));
const labels = useLabels();
const uncontrolled = ref<string[]>([...props.defaultValues]);
const root = useTemplateRef<HTMLDivElement>("root");
useFormReset(
  () => root.value,
  () => props.values !== undefined,
  () => (uncontrolled.value = [...props.defaultValues]),
);
const draft = ref("");
const CLOSED: TagSuggestionState = { open: false, active: -1 };
const OPEN: TagSuggestionState = { open: true, active: -1 };
const list = ref<TagSuggestionState>(CLOSED);
const inputId = useId();
const listId = useId();
const descriptionId = useId();
const errorId = useId();

const current = computed(() => (props.values !== undefined ? props.values : uncontrolled.value));
const resolvedSize = computed(() => defaults.value.size ?? "md");
const resolvedRemoveLabel = computed(() => props.removeLabel ?? labels.value.removeItem);
const atLimit = computed(
  () => props.maxTags !== undefined && current.value.length >= props.maxTags,
);
const describedBy = computed(() =>
  props.error ? errorId : props.description ? descriptionId : undefined,
);
const filteredSuggestions = computed(() =>
  filterTagSuggestions(props.suggestions, draft.value, current.value, props.allowDuplicates),
);

const commit = (raw: string) => {
  const next = addTagValue(current.value, raw, {
    maxTags: props.maxTags,
    allowDuplicates: props.allowDuplicates,
  });
  if (!next) return false;
  if (props.values === undefined) uncontrolled.value = next;
  emit("valuesChange", next);
  draft.value = "";
  list.value = OPEN;
  return true;
};

const addTyped = (text: string) => {
  draft.value = text;
  list.value = OPEN;
  return commit(text);
};

const remove = (index: number) => {
  if (props.disabled) return;
  const next = removeTagAt(current.value, index);
  if (props.values === undefined) uncontrolled.value = next;
  emit("valuesChange", next);
};

const shown = computed(() =>
  list.value.open && !props.disabled && !atLimit.value ? filteredSuggestions.value : [],
);

const onCompositionEnd = (event: CompositionEvent) => {
  takeTypedComma(event, event.currentTarget as HTMLInputElement, addTyped);
};

const onInput = (event: Event) => {
  if (takeTypedComma(event as InputEvent, event.currentTarget as HTMLInputElement, addTyped))
    return;
  draft.value = (event.target as HTMLInputElement).value;
  list.value = OPEN;
};

const onKeyDown = (event: KeyboardEvent) => {
  const action = tagInputKey(event, {
    draft: draft.value,
    tags: current.value.length,
    matches: filteredSuggestions.value,
    state: list.value,
  });
  if (!action || props.disabled) return;
  event.preventDefault();
  if (action.type === "add") commit(action.tag);
  else if (action.type === "remove-last") remove(current.value.length - 1);
  else {
    list.value = action.state;
    revealTagSuggestion(listId, action.state.active);
  }
};
</script>

<template>
  <div
    ref="root"
    :data-size="resolvedSize"
    :data-invalid="error ? 'true' : undefined"
    :data-disabled="disabled ? 'true' : undefined"
    :class="rootPart('TagInput')"
  >
    <label :for="inputId" :class="TAG_INPUT_PARTS.label">{{ label }}</label>
    <div :class="TAG_INPUT_PARTS.box">
      <div :class="TAG_INPUT_PARTS.tags">
        <span
          v-for="(tag, index) in current"
          :key="`${tag}-${index}`"
          :title="formatRemoveTagLabel(resolvedRemoveLabel, tag)"
        >
          <Chip
            variant="standard"
            :label="tag"
            :icon-start="x"
            :disabled="disabled"
            @press="remove(index)"
          />
        </span>
      </div>
      <input
        :id="inputId"
        type="text"
        :class="TAG_INPUT_PARTS.input"
        :placeholder="current.length === 0 ? placeholder : undefined"
        :value="draft"
        :disabled="disabled || atLimit"
        :aria-invalid="error ? true : undefined"
        :aria-describedby="describedBy"
        v-bind="tagInputAttributes(listId, suggestions, shown, list.active)"
        @focus="list = OPEN"
        @blur="list = CLOSED"
        @input="onInput"
        @compositionend="onCompositionEnd"
        @keydown="onKeyDown"
      />
    </div>
    <!-- What a form submits: every tag, and nothing of the text that is not one yet. -->
    <template v-if="name !== undefined">
      <input
        v-for="(tag, index) in current"
        :key="`${tag}-${index}`"
        type="hidden"
        :name="name"
        :value="tag"
        :disabled="disabled"
      />
    </template>
    <div
      v-if="shown.length > 0"
      :id="listId"
      role="listbox"
      :aria-label="label"
      :class="TAG_INPUT_PARTS.suggestions"
    >
      <button
        v-for="(item, index) in shown"
        :id="tagSuggestionId(listId, index)"
        :key="item"
        type="button"
        role="option"
        tabindex="-1"
        :aria-selected="index === list.active"
        :data-active="index === list.active ? 'true' : undefined"
        :class="TAG_INPUT_PARTS.suggestion"
        @mousedown.prevent
        @click="commit(item)"
      >
        {{ item }}
      </button>
    </div>
    <p v-if="description && !error" :id="descriptionId" :class="TAG_INPUT_PARTS.description">
      {{ description }}
    </p>
    <p v-if="error" :id="errorId" role="alert" :class="TAG_INPUT_PARTS.error">
      {{ error }}
    </p>
  </div>
</template>
