<script setup lang="ts">
import { x } from "@acme/tokens/icons";
import {
  addTagValue,
  filterTagSuggestions,
  formatRemoveTagLabel,
  removeTagAt,
  rootPart,
  TAG_INPUT_PARTS,
  type TagInputBaseProps,
} from "@acme/ui-core";
import { computed, ref, useId } from "vue";
import Chip from "./Chip.vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type { TagInputSize } from "@acme/ui-core";
export type TagInputProps = TagInputBaseProps;

const props = withDefaults(defineProps<TagInputProps>(), {
  values: undefined,
  defaultValues: () => [],
  allowDuplicates: false,
  disabled: false,
});
const emit = defineEmits<{
  valuesChange: [values: string[]];
}>();

const defaults = useDefaults("TagInput", () => ({ size: props.size }));
const labels = useLabels();
const uncontrolled = ref<string[]>([...props.defaultValues]);
const draft = ref("");
const focused = ref(false);
const inputId = useId();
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
  if (!next) return;
  if (props.values === undefined) uncontrolled.value = next;
  emit("valuesChange", next);
  draft.value = "";
};

const remove = (index: number) => {
  if (props.disabled) return;
  const next = removeTagAt(current.value, index);
  if (props.values === undefined) uncontrolled.value = next;
  emit("valuesChange", next);
};

const onKeyDown = (event: KeyboardEvent) => {
  if (props.disabled) return;
  if (event.key === "Enter" || event.key === ",") {
    if (draft.value.trim()) {
      event.preventDefault();
      commit(draft.value);
    }
  } else if (event.key === "Backspace" && !draft.value && current.value.length > 0) {
    event.preventDefault();
    remove(current.value.length - 1);
  }
};
</script>

<template>
  <div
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
        @focus="focused = true"
        @blur="focused = false"
        @input="draft = ($event.target as HTMLInputElement).value"
        @keydown="onKeyDown"
      />
    </div>
    <div
      v-if="focused && !disabled && !atLimit && filteredSuggestions.length > 0"
      role="listbox"
      :aria-label="label"
      :class="TAG_INPUT_PARTS.suggestions"
    >
      <button
        v-for="item in filteredSuggestions"
        :key="item"
        type="button"
        role="option"
        aria-selected="false"
        :class="TAG_INPUT_PARTS.suggestion"
        @mousedown.prevent="commit(item)"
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
