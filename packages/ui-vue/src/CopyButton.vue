<script setup lang="ts">
import { check, copy } from "@acme/tokens/icons";
import {
  COPY_BUTTON_PARTS,
  type CopyButtonBaseProps,
  copyTextToClipboard,
  DEFAULT_COPIED_DURATION_MS,
  rootPart,
} from "@acme/ui-core";
import { computed, onBeforeUnmount, ref } from "vue";
import Button from "./Button.vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";

export type { CopyButtonSize, CopyButtonVariant } from "@acme/ui-core";
export type CopyButtonProps = CopyButtonBaseProps;

const props = withDefaults(defineProps<CopyButtonProps>(), {
  disabled: false,
  copiedDuration: DEFAULT_COPIED_DURATION_MS,
});
const emit = defineEmits<{
  copy: [value: string];
}>();

const defaults = useDefaults("CopyButton", () => ({ variant: props.variant, size: props.size }));
const labels = useLabels();
const copied = ref(false);
let timer: number | undefined;

const resolvedLabel = computed(() => props.label ?? labels.value.copy);
const resolvedCopiedLabel = computed(() => props.copiedLabel ?? labels.value.copied);
const resolvedVariant = computed(() => defaults.value.variant ?? "secondary");
const resolvedSize = computed(() => defaults.value.size ?? "md");

const handlePress = () => {
  if (props.disabled) return;
  void copyTextToClipboard(props.value);
  copied.value = true;
  emit("copy", props.value);
  if (timer !== undefined) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    copied.value = false;
  }, props.copiedDuration);
};

onBeforeUnmount(() => {
  if (timer !== undefined) window.clearTimeout(timer);
});
</script>

<template>
  <span :class="rootPart('CopyButton')" :data-copied="copied ? 'true' : 'false'">
    <Button
      :variant="resolvedVariant"
      :size="resolvedSize"
      :disabled="disabled"
      :icon-start="copied ? check : copy"
      @press="handlePress"
    >
      {{ copied ? resolvedCopiedLabel : resolvedLabel }}
    </Button>
    <span :class="COPY_BUTTON_PARTS.live" aria-live="polite" role="status">
      {{ copied ? resolvedCopiedLabel : "" }}
    </span>
  </span>
</template>
