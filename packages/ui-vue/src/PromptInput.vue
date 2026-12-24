<script setup lang="ts">
import { paperclip, send, square, x } from "@acme/tokens/icons";
import {
  PROMPT_INPUT_PARTS,
  type PromptInputBaseProps,
  canSubmitPrompt,
  detectPromptTrigger,
  formatRemoveAttachmentLabel,
  rootPart,
  submitsPrompt,
} from "@acme/ui-core";
import { computed } from "vue";
import { keepValue } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type { PromptAttachment, PromptOption, PromptTriggerMatch } from "@acme/ui-core";

export type PromptInputProps = PromptInputBaseProps & {
  onAttach?: () => void;
  onRemoveAttachment?: (id: string) => void;
};

const props = withDefaults(defineProps<PromptInputProps>(), {
  placeholder: undefined,
  disabled: false,
  streaming: false,
  models: undefined,
  model: undefined,
  attachments: undefined,
  submitLabel: undefined,
  stopLabel: undefined,
  attachLabel: undefined,
  onAttach: undefined,
  onRemoveAttachment: undefined,
});
const emit = defineEmits<{
  "update:value": [value: string];
  submit: [value: string];
  stop: [];
  modelChange: [model: string];
  trigger: [trigger: string, query: string];
}>();

const labels = useLabels();
const submittable = computed(() => canSubmitPrompt(props.value, props.disabled, props.streaming));
const shownModel = computed(() => props.model ?? props.models?.[0]?.value ?? "");
const resolvedSubmit = computed(() => props.submitLabel ?? labels.value.send);
const resolvedStop = computed(() => props.stopLabel ?? labels.value.stop);
const resolvedAttach = computed(() => props.attachLabel ?? labels.value.attach);

const handleInput = (event: Event) => {
  const target = event.currentTarget as HTMLTextAreaElement;
  const { value: next, selectionStart: caret } = target;
  emit("update:value", next);
  const match = detectPromptTrigger(next, caret);
  if (match) emit("trigger", match.trigger, match.query);
  keepValue(target, () => props.value);
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (!submitsPrompt(event)) return;
  event.preventDefault();
  if (submittable.value) emit("submit", props.value);
};

const handleModelChange = (event: Event) => {
  const target = event.currentTarget as HTMLSelectElement;
  emit("modelChange", target.value);
  keepValue(target, () => shownModel.value);
};

const handlePress = () => {
  if (props.streaming) emit("stop");
  else if (submittable.value) emit("submit", props.value);
};
</script>

<template>
  <div
    :class="rootPart('PromptInput')"
    :data-disabled="disabled ? 'true' : 'false'"
    :data-streaming="streaming ? 'true' : 'false'"
  >
    <div v-if="attachments && attachments.length > 0" :class="PROMPT_INPUT_PARTS.attachments">
      <span v-for="item in attachments" :key="item.id" :class="PROMPT_INPUT_PARTS.attachment">
        <span :class="PROMPT_INPUT_PARTS.attachmentLabel">{{ item.label }}</span>
        <button
          v-if="onRemoveAttachment"
          type="button"
          :class="PROMPT_INPUT_PARTS.attachmentRemove"
          :aria-label="formatRemoveAttachmentLabel(labels.removeItem, item.label)"
          :disabled="disabled"
          @click="onRemoveAttachment(item.id)"
        >
          <Icon :icon="x" size="sm" />
        </button>
      </span>
    </div>
    <div :class="PROMPT_INPUT_PARTS.field" :data-text="value">
      <textarea
        :class="PROMPT_INPUT_PARTS.textarea"
        :aria-label="label"
        :placeholder="placeholder"
        :disabled="disabled"
        :rows="2"
        :value="value"
        @input="handleInput"
        @keydown="handleKeyDown"
      />
    </div>
    <div :class="PROMPT_INPUT_PARTS.toolbar">
      <div :class="PROMPT_INPUT_PARTS.leading">
        <button
          v-if="onAttach"
          type="button"
          :class="PROMPT_INPUT_PARTS.attach"
          :aria-label="resolvedAttach"
          :disabled="disabled"
          @click="onAttach()"
        >
          <Icon :icon="paperclip" size="sm" />
        </button>
        <select
          v-if="models && models.length > 0"
          :class="PROMPT_INPUT_PARTS.model"
          :aria-label="labels.model"
          :disabled="disabled"
          :value="shownModel"
          @change="handleModelChange"
        >
          <option v-for="option in models" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </div>
      <div :class="PROMPT_INPUT_PARTS.trailing">
        <!-- One button that is Send or Stop, so that it keeps the focus as a press turns it into the
          other. With nothing to send it only says that it is disabled: the native attribute would
          drop the focus as the prompt that was sent is cleared. -->
        <button
          type="button"
          :class="streaming ? PROMPT_INPUT_PARTS.stop : PROMPT_INPUT_PARTS.submit"
          :aria-label="streaming ? resolvedStop : resolvedSubmit"
          :disabled="disabled && !streaming"
          :aria-disabled="(!streaming && !submittable) || undefined"
          @click="handlePress"
        >
          <Icon :icon="streaming ? square : send" size="sm" />
          <span>{{ streaming ? resolvedStop : resolvedSubmit }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
